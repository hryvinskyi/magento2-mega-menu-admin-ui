<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Overview;

use Hryvinskyi\Clock\Test\Integration\Fixture\FixedUtcTime;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftContentReader;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ReadsAnIslandPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Catalog\Test\Fixture\Category as CategoryFixture;
use Magento\Cms\Api\PageRepositoryInterface;
use Magento\Cms\Test\Fixture\Page as PageFixture;
use Magento\Framework\App\Request\Http;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Store\Test\Fixture\Store as StoreFixture;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Config as ConfigFixture;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureBeforeTransaction;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class OverviewPageTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;
    use ReadsAnIslandPage;

    private const SWITCHED_OFF = '2026-11-17 15:40:00';

    /** @var string */
    protected $resource = AdminResources::VIEW;

    /** @var string */
    protected $uri = 'backend/hryvinskyi_mega_menu/overview/index';

    /** @var string */
    protected $httpMethod = Http::METHOD_GET;

    #[DataFixtureBeforeTransaction(StoreFixture::class, ['code' => 'proposed', 'name' => 'Proposed'])]
    public function testThePublishedHeaderStaysVisibleWhenItsDraftMovesToAnotherView(): void
    {
        $stores = $this->service(StoreManagerInterface::class);
        $versions = $this->service(EditedVersions::class);
        $reader = $this->service(DraftContentReader::class);
        $editor = $this->service(VersionEditingInterface::class);
        $id = ShopMenus::create('Main', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => ['Totes']]);
        ShopMenus::publish($id);
        $draft = $versions->loaded($id, null);
        $editor->saveDraft($id, $reader->read($draft['tree'], $draft['design'], [
            'place' => MenuInterface::PLACE_HEADER,
            'storeIds' => [(int)$stores->getStore('proposed')->getId()],
        ]), ShopMenus::ACTOR);

        $page = $this->page('/store/1');
        self::assertSame($id, $this->at($page, 'menu', 'id'));
        self::assertTrue($this->at($page, 'menu', 'placed'));
        self::assertTrue($this->at($page, 'draft', 'placementChanged'));
        $view = $this->view($page, 1);
        self::assertSame($id, $this->at($view, 'menu', 'id'));
        self::assertSame(2, $this->at($view, 'now', 'links'));
        self::assertTrue($this->at($view, 'now', 'current'), 'Publishing wrote the header the schedule calls for.');
    }

    public function testAViewerGetsWhatIsLiveWhatIsDueAndWhatTheDraftWouldChange(): void
    {
        $id = ShopMenus::create('Overview shop', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => ['Totes']]);
        ShopMenus::publish($id);
        ShopMenus::draft($id, ['Ideas' => []]);
        MenuCampaigns::save($id, 'Spring', MenuCampaigns::STARTS_LATER, MenuCampaigns::ENDS_LATER);
        $this->deny(AdminResources::MENUS);
        $page = $this->page('/store/1/menu/' . $id, false);

        self::assertSame($id, $this->at($page, 'menu', 'id'));
        self::assertSame(1, $this->at($page, 'live', 'number'));
        self::assertSame('Spring', $this->at($page, 'course', 0, 'name'));
        self::assertTrue($this->at($page, 'course', 1, 'returns'));
        self::assertIsString($this->at($page, 'draft', 'base'));
        self::assertSame('added', $this->at($page, 'draft', 'changes', 0, 'kind'));
    }

    #[DataFixture(PageFixture::class, ['identifier' => 'mm-care', 'title' => 'Care guide'], 'page')]
    public function testALinkToAPageThatWasSwitchedOffIsTracedToThePageAndTheMomentItWas(): void
    {
        $id = ShopMenus::create('With a page', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::saveDraft($id, $this->service(TreeParserInterface::class)->parse((string)json_encode([
            'v' => 1,
            'kids' => [
                [
                    'id' => 'i_bags', 'k' => 'item', 't' => ['*' => 'Bags'], 'link' => ['k' => 'none'], 'sub' => 'drop',
                    'kids' => [
                        ['id' => 'l_care', 'k' => 'item', 'link' => ['k' => 'cms', 'id' => 'mm-care']],
                        ['id' => 'l_spa', 'k' => 'item', 't' => ['*' => 'Spa'], 'link' => ['k' => 'none']],
                    ],
                ],
            ],
        ], JSON_THROW_ON_ERROR)));
        ShopMenus::publish($id);
        $clock = FixedUtcTime::setTo(self::SWITCHED_OFF);
        try {
            $pages = $this->service(PageRepositoryInterface::class);
            $care = $pages->getById($this->pageId());
            $care->setIsActive(false);
            $pages->save($care);
        } finally {
            $clock->restore();
        }
        $page = $this->page('/store/1');

        self::assertSame(
            ['cms', 'off', 'Care guide', self::SWITCHED_OFF],
            [
                $this->at($page, 'hidden', 0, 'kind'), $this->at($page, 'hidden', 0, 'state'),
                $this->at($page, 'hidden', 0, 'name'), $this->at($page, 'hidden', 0, 'at', 'at'),
            ]
        );
        self::assertSame([['item' => 'Bags', 'under' => null]], $this->at($page, 'hidden', 0, 'places'));
    }

    #[
        ConfigFixture('general/store_information/name', 'Linden & Co.', 'store', 'default'),
        ConfigFixture('design/header/welcome', 'Free delivery', 'store', 'default'),
        ConfigFixture('web/default/cms_home_page', 'mm-home', 'store', 'default'),
        DataFixture(PageFixture::class, ['identifier' => 'mm-home', 'title' => 'Autumn']),
        DataFixture(CategoryFixture::class, ['name' => 'Mmfront bags']),
    ]
    public function testAStoreViewWithoutAMenuIsDescribedByItsOwnHeaderAndHomePage(): void
    {
        $page = $this->page('/store/1');
        $front = null;
        foreach ((array)$this->at($page, 'shops') as $shop) {
            $front = $this->at($shop, 'id') === 1 ? $shop : $front;
        }

        self::assertSame(
            ['Linden & Co.', 'Free delivery', 'Autumn'],
            [$this->at($front, 'brand'), $this->at($front, 'welcome'), $this->at($front, 'home', 'title')]
        );
        self::assertContains('Mmfront bags', array_column((array)$this->at($front, 'categories'), 'name'));
        self::assertNull($this->at($this->view($page, 1), 'now'));
    }

    /**
     * The page's document as the browser is given it
     *
     * @param string $address What follows the page's own address
     * @param bool $mayManage Whether the admin may open the menus
     * @return mixed
     */
    private function page(string $address, bool $mayManage = true): mixed
    {
        $this->dispatch($this->uri . $address);
        self::assertSame(200, $this->httpResponse()->getHttpResponseCode());
        $page = $this->islandPage((string)$this->httpResponse()->getBody(), 'mega-menu-overview');
        self::assertSame($mayManage, $this->at($page, 'permissions', 'menus'));

        return $this->at($page, 'data');
    }

    /**
     * What the document says of a store view
     *
     * @param mixed $page
     * @param int $storeId
     * @return mixed
     */
    private function view(mixed $page, int $storeId): mixed
    {
        foreach ((array)$this->at($page, 'views') as $view) {
            if ($this->at($view, 'id') === $storeId) {
                return $view;
            }
        }
        self::fail('The page has no store view ' . $storeId . '.');
    }

    /**
     * @return int
     */
    private function pageId(): int
    {
        $id = DataFixtureStorageManager::getStorage()->get('page')?->getData('page_id');
        self::assertIsNumeric($id);

        return (int)$id;
    }

    /**
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private function service(string $type): object
    {
        $service = Bootstrap::getObjectManager()->get($type);
        self::assertInstanceOf($type, $service);

        return $service;
    }
}
