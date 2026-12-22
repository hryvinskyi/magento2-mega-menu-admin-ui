<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Suggestions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\StandIn;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;
use Magento\Framework\App\Request\Http;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;
use PHPUnit\Framework\Attributes\DataProvider;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class SuggestionsPageTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const PAGE = 'backend/hryvinskyi_mega_menu/suggestions/';

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = self::PAGE . 'index';

    /** @var string */
    protected $httpMethod = Http::METHOD_GET;

    public function testAViewerCanReadTheSelectedDraft(): void
    {
        $menu = ShopMenus::create('Selected draft', MenuInterface::PLACE_MANUAL, [])->getId();
        $this->deny(AdminResources::SUGGESTIONS);
        $this->dispatch($this->uri . '/menu/' . $menu . '/store/1');
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $page = $this->islandPage((string)$this->httpResponse()->getBody(), 'mega-menu-suggestions');
        self::assertFalse($this->at($page, 'data', 'respond'));
        self::assertSame($menu, $this->at($page, 'data', 'menu'));
        self::assertSame(1, $this->at($page, 'data', 'store'));
        $choices = $this->at($page, 'data', 'menus');
        self::assertIsArray($choices);
        self::assertSame([1], array_column($choices, 'storeIds', 'id')[$menu] ?? null);
        $scope = ['menu' => $menu, 'store' => 1];
        $read = $this->post(self::PAGE . 'review', $scope);
        self::assertSame('idle', $this->at($read, 'review', 'state'));
    }

    public function testWithoutAnAddressThePageOpensTheMenuWhoseSuggestionsWait(): void
    {
        ShopMenus::create('Nothing waits here', MenuInterface::PLACE_MANUAL, []);
        $menu = ShopMenus::create('Something waits here', MenuInterface::PLACE_MANUAL, [])->getId();
        $waiting = $this->createStub(WaitingSuggestionsInterface::class);
        $waiting->method('byStoreView')->willReturn([$menu => [1 => 2]]);

        StandIn::during(WaitingSuggestionsInterface::class, $waiting, function () use ($menu): void {
            $this->dispatch($this->uri);
            $page = $this->islandPage((string)$this->httpResponse()->getBody(), 'mega-menu-suggestions');
            self::assertSame([$menu, 1], [$this->at($page, 'data', 'menu'), $this->at($page, 'data', 'store')]);
        });
    }

    public function testAViewerCanReadTheBarsOfTheReviewedMenusDraftAlone(): void
    {
        $menu = ShopMenus::create('Measured', MenuInterface::PLACE_MANUAL, [])->getId();
        ShopMenus::draft($menu, ['Travel' => [], 'Journal' => []]);
        ShopMenus::draft(ShopMenus::create('Another', MenuInterface::PLACE_MANUAL, [])->getId(), ['Gifts' => []]);
        $this->deny(AdminResources::SUGGESTIONS);

        $read = $this->post(self::PAGE . 'bars', ['menu' => $menu]);

        $bars = $this->at($read, 'bars');
        self::assertIsArray($bars);
        self::assertCount(1, $bars);
        $entries = $this->at($read, 'bars', 0, 'entries');
        self::assertIsArray($entries);
        self::assertSame(['Travel', 'Journal'], array_column($entries, 'title'));
        self::assertNotSame([], $this->at($read, 'fonts'));
    }

    /** @return iterable<string,array{string}> */
    public static function writes(): iterable
    {
        yield 'generation' => ['refresh'];
        yield 'draft write' => ['accept'];
        yield 'dismissal' => ['reject'];
    }

    #[DataProvider('writes')]
    public function testAViewerCannotQueueOrAnswer(string $action): void
    {
        $this->deny(AdminResources::SUGGESTIONS);
        $scope = ['menu' => ShopMenus::create('Read only', MenuInterface::PLACE_MANUAL, [])->getId(), 'store' => 1];
        self::assertSame(403, $this->send(self::PAGE . $action, $scope)->getHttpResponseCode(), $action);
    }

    public function testAnsweringAloneDoesNotAllowSavingADraft(): void
    {
        $this->deny(AdminResources::MENUS);
        $menu = ShopMenus::create('Cannot save', MenuInterface::PLACE_MANUAL, [])->getId();
        $response = $this->send(self::PAGE . 'accept', [
            'menu' => $menu, 'store' => 1, 'generation' => 1, 'revision' => 0,
            'baseKey' => 'previous', 'ids' => ['old'],
        ]);
        self::assertSame(403, $response->getHttpResponseCode());
    }

    /** @return iterable<string,array{string,array<string,string|list<string>>}> */
    public static function obsoleteAnswers(): iterable
    {
        yield 'draft write' => ['accept', ['ids' => ['old']]];
        yield 'dismissal' => ['reject', ['id' => 'old']];
        yield 'comparison' => ['preview', ['id' => 'old']];
    }

    /** @param array<string,string|list<string>> $fields */
    #[DataProvider('obsoleteAnswers')]
    public function testARequestQueuesOnlyAndTheEndpointsReturnConflictForAnObsoleteAnswer(
        string $action,
        array $fields
    ): void {
        $menu = ShopMenus::create('Pending review', MenuInterface::PLACE_MANUAL, [])->getId();
        ShopMenus::draft($menu, ['Travel' => []]);
        if ($action !== 'accept') {
            $this->deny(AdminResources::MENUS);
        }
        $scope = ['menu' => $menu, 'store' => 1];
        $response = $this->send(self::PAGE . 'refresh', $scope + ['initial' => false]);
        self::assertSame(200, $response->getHttpResponseCode());
        $read = $this->post(self::PAGE . 'review', $scope);
        self::assertSame('queued', $this->at($read, 'review', 'state'));
        $stamp = $scope + ['generation' => 1, 'revision' => 0, 'baseKey' => 'previous'];
        $result = $this->post(self::PAGE . $action, $stamp + $fields, 409);
        self::assertSame('stale_draft', $result['refused'] ?? null);
        self::assertSame(['Travel'], ShopMenus::draftBar($menu));
    }
}
