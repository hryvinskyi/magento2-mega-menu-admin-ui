<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Clicks;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClickHistory;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\LiveDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ReportPeriod;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickRecorderInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\Framework\App\Request\Http;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class ClicksPageTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = 'backend/hryvinskyi_mega_menu/clicks/index';

    /** @var string */
    protected $httpMethod = Http::METHOD_GET;

    public function testAViewerSeesTheFirstClicksOnThePublishedMenuTheSameDay(): void
    {
        $id = $this->clicked();
        ShopMenus::draft($id, ['Unpublished' => []]);
        $this->deny(AdminResources::MENUS);
        $this->dispatch($this->uri . '/store/1/menu/' . $id);
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $page = $this->islandPage((string)$this->httpResponse()->getBody(), 'mega-menu-clicks');
        self::assertSame($id, $this->at($page, 'data', 'menu'));
        self::assertTrue($this->at($page, 'data', 'counted', 'today'));
        self::assertSame(['wide' => [0], 'phone' => [1]], $this->at($page, 'data', 'counted', 'clicks'));
        self::assertSame('i_totes', $this->at($page, 'data', 'counted', 'links', 0, 'link'));
        self::assertSame('Totes', $this->at($page, 'data', 'links', 1, 'title'));
        self::assertSame(['Bags'], $this->at($page, 'data', 'links', 1, 'path'));
        self::assertSame([['key' => 'i_bags', 'kind' => 'dropdown']], $this->at($page, 'data', 'map', 'items'));
    }

    public function testTheNextDayReadIncludesTheRecordedVersionAndDestination(): void
    {
        $id = $this->clicked();
        $tomorrow = $this->service(UtcClockInterface::class)->now()->modify('+1 day');
        $period = $this->service(ReportPeriod::class)->of($id, [1], $tomorrow);
        self::assertNotNull($period);
        self::assertFalse($period['today']);
        $links = $this->service(ClickHistory::class)->of($id, $period)['links'];
        self::assertSame([['top' => 'i_bags', 'link' => 'i_totes', 'wide' => [0], 'phone' => [1]]], $links);
        $live = $this->service(LiveDays::class)->of($id, $period, $tomorrow);
        self::assertSame(1, $live['versions'][0]['number'] ?? null);
        self::assertSame([$live['versions'][0]['id']], $live['days']);
    }

    public function testAnInvalidStoreCannotBroadenTheReport(): void
    {
        $id = ShopMenus::create('Store scope', MenuInterface::PLACE_MANUAL, [])->getId();
        $this->dispatch($this->uri . '/store/1.5/menu/' . $id);
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $page = $this->islandPage((string)$this->httpResponse()->getBody(), 'mega-menu-clicks');
        self::assertTrue($this->at($page, 'data', 'failed'));
        self::assertNull($this->at($page, 'data', 'counted'));
    }

    /**
     * Publish a menu with one dropdown in the header of a store view, and click the link in it on a phone
     *
     * @return int The menu
     */
    private function clicked(): int
    {
        $id = ShopMenus::create('Counted menu', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => ['Totes']]);
        ShopMenus::publish($id);
        $rev = $this->service(WrittenMenuLookupInterface::class)->writtenMenuOf($id, 1)?->getHead()->getRevision();
        self::assertIsString($rev);
        self::assertTrue($this->service(ClickRecorderInterface::class)
            ->record($id, 1, $rev, 'i_bags', 'i_totes', true));

        return $id;
    }

    /**
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private function service(string $type): object
    {
        $service = $this->testObjects()->get($type);
        self::assertInstanceOf($type, $service);

        return $service;
    }
}
