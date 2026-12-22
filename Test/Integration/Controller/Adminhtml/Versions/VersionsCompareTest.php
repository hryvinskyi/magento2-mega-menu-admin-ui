<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Versions;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\TestCase\AbstractBackendController;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class VersionsCompareTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const ROUTE = 'backend/hryvinskyi_mega_menu/versions/compare';

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = self::ROUTE;

    /** @var string */
    protected $httpMethod = HttpRequest::METHOD_POST;

    protected function setUp(): void
    {
        parent::setUp();
        $this->httpRequest()->setQueryValue('form_key', $this->formKey());
    }

    public function testBothSignedFramesShowTheirOwnContentForTheSameGuestVisit(): void
    {
        $id = ShopMenus::create('Compare', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => [], 'Sale' => []]);
        ShopMenus::publish($id);
        ShopMenus::campaign(
            $id,
            'Spring',
            'Sale',
            MenuCampaigns::instantOf('2099-03-02T00:00'),
            MenuCampaigns::ENDS_LATER
        );
        ShopMenus::draft($id, ['Ideas' => []]);
        $this->deny(AdminResources::MENUS);
        $result = $this->post(self::ROUTE . '/id/' . $id, ['version' => MenuCampaigns::of($id)[0]->getId()]);

        self::assertSame(['i_bags', 'i_sale'], $this->parts($result['regular'] ?? null, $id, '2099-03-02'));
        self::assertSame(['i_sale', 'i_bags'], $this->parts($result['selected'] ?? null, $id, '2099-03-02'));
        self::assertSame(['Ideas'], ShopMenus::draftBar($id));
    }

    public function testADraftHasNoPairUntilPublishedWhileACampaignOverItHasOneAndThenUsesTodaysVisit(): void
    {
        $id = ShopMenus::create('Draft comparison', MenuInterface::PLACE_HEADER, [1])->getId();
        $route = self::ROUTE . '/id/' . $id;
        ShopMenus::draft($id, ['Bags' => [], 'Sale' => []]);
        $versions = $this->testObjects()->get(MenuVersionsInterface::class);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        $body = ['version' => $versions->draftOf($id)->getId()];
        self::assertSame(['regular' => null, 'selected' => null], $this->post($route, $body));

        ShopMenus::campaign($id, 'Early', 'Sale', MenuCampaigns::instantOf('2099-03-02T00:00'), MenuCampaigns::ENDS_LATER);
        $over = $this->post($route, ['version' => MenuCampaigns::of($id)[0]->getId()]);
        self::assertSame(['i_bags', 'i_sale'], $this->parts($over['regular'] ?? null, $id, '2099-03-02'));
        self::assertSame(['i_sale', 'i_bags'], $this->parts($over['selected'] ?? null, $id, '2099-03-02'));

        ShopMenus::publish($id);
        ShopMenus::draft($id, ['Sale' => []]);
        $answer = $this->post($route, ['version' => $versions->draftOf($id)->getId()]);
        $clock = $this->testObjects()->get(StoreClocksInterface::class);
        self::assertInstanceOf(StoreClocksInterface::class, $clock);
        $today = $clock->forStore(0)->now()->format('Y-m-d');
        self::assertSame(['i_sale'], $this->parts($answer['selected'] ?? null, $id, $today));
    }

    public function testNeitherAForeignCampaignNorAPublishedVersionCanBeTheSelectedSide(): void
    {
        $id = ShopMenus::create('Own', MenuInterface::PLACE_HEADER, [1])->getId();
        $other = ShopMenus::create('Other', MenuInterface::PLACE_MANUAL, [1])->getId();
        ShopMenus::draft($id, ['Bags' => []]);
        ShopMenus::publish($id);
        $foreign = MenuCampaigns::save($other, 'Other sale', null, null);
        $versions = $this->testObjects()->get(MenuVersionsInterface::class);
        self::assertInstanceOf(MenuVersionsInterface::class, $versions);
        foreach ([$foreign->getId(), $versions->regularInEffect($id)?->getId()] as $version) {
            $response = $this->send(self::ROUTE . '/id/' . $id, ['version' => $version]);
            self::assertSame(404, $response->getHttpResponseCode());
            self::assertTrue(json_decode((string) $response->getBody(), true) === ['error' => 'unknown_menu']);
        }
    }

    /** @return list<string> */
    private function parts(mixed $address, int $menuId, string $day): array
    {
        self::assertIsString($address);
        parse_str((string) parse_url($address, PHP_URL_QUERY), $facts);
        self::assertSame(
            [(string) $menuId, '1', '0', 'home', $day],
            array_map(static fn (string $key): mixed => $facts[$key] ?? null, ['menu', 'store', 'group', 'page', 'day'])
        );
        self::assertTrue(is_string($facts['sig'] ?? null) && $facts['sig'] !== '');
        $token = $facts['draft'] ?? null;
        self::assertIsString($token);
        $kept = $this->testObjects()->get(KeptDraftsInterface::class);
        self::assertInstanceOf(KeptDraftsInterface::class, $kept);
        $content = $kept->contentOf($token, $menuId);
        self::assertNotNull($content);

        return $content->getTree()->getIds();
    }
}
