<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Magento\Catalog\Test\Fixture\Category as CategoryFixture;
use Magento\Framework\App\Cache\Type\Translate as TranslateCache;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\Framework\Model\AbstractModel;
use Magento\Store\Model\ScopeInterface;
use Magento\Store\Model\StoreManagerInterface;
use Magento\Store\Test\Fixture\Store as StoreFixture;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\Cache;
use Magento\TestFramework\Fixture\Config;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureBeforeTransaction;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;
use Magento\Translation\Model\ResourceModel\StringUtils as Translations;

/**
 * The catalogue the editor chooses from, through its address: the categories of the store view the address names,
 * each marked when an item of the menu's draft bar links to it
 *
 * Seeing the module is enough to read it; the parent class adds the access tests, so an admin without that
 * permission is refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorCatalogueTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const CATALOGUE = 'backend/hryvinskyi_mega_menu/editor/catalogue';
    private const DEFAULT_STORE_VIEW = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::CATALOGUE;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_GET;

    #[
        DataFixture(CategoryFixture::class, ['name' => 'Bags', 'url_key' => 'mm-editor-bags'], as: 'bags'),
        DataFixture(CategoryFixture::class, [
            'name' => 'Wallets',
            'url_key' => 'mm-editor-wallets',
            'include_in_menu' => false,
        ], as: 'wallets'),
    ]
    public function testACategoryOfTheStoreViewIsMarkedInTheBarWhenAnItemOfTheDraftsBarLinksToIt(): void
    {
        $bags = $this->fixtureId('bags');
        $wallets = $this->fixtureId('wallets');
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
        ShopMenus::saveDraft($menu->getId(), $this->service(TreeParserInterface::class)->parse((string) json_encode([
            'v' => 1,
            'kids' => [['id' => 'i_bags', 'k' => 'item', 'link' => ['k' => 'cat', 'id' => $bags]]],
        ], JSON_THROW_ON_ERROR)));

        $answer = $this->read(
            self::CATALOGUE . '/id/' . $menu->getId() . '/storeId/' . self::DEFAULT_STORE_VIEW
        );

        $categories = $this->at($answer, 'categories');
        self::assertIsArray($categories, (string) json_encode($answer));
        $inBar = array_column($categories, 'inBar', 'id');
        $names = array_column($categories, 'name', 'id');
        $tabs = array_column($categories, 'tabEligible', 'id');
        $groups = array_column($categories, 'included', 'id');
        self::assertSame(
            [false, true, false],
            [$tabs[$bags] ?? null, $groups[$bags] ?? null, $groups[$wallets] ?? null]
        );
        self::assertSame(
            [true, false, 'Bags', 'Wallets'],
            [$inBar[$bags] ?? null, $inBar[$wallets] ?? null, $names[$bags] ?? null, $names[$wallets] ?? null]
        );
        self::assertIsArray($this->at($answer, 'pages'), (string) json_encode($answer));
    }

    #[
        DataFixtureBeforeTransaction(StoreFixture::class, ['code' => 'de', 'name' => 'Deutsch']),
        Config('general/locale/code', 'de_DE', ScopeInterface::SCOPE_STORE, 'de'),
        Cache(TranslateCache::TYPE_IDENTIFIER, false),
    ]
    public function testTheLinkToAWholeCategoryIsWordedAsTheVisitorsOfTheAskedStoreViewReadIt(): void
    {
        $german = (int) $this->service(StoreManagerInterface::class)->getStore('de')->getId();
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_MANUAL, [self::DEFAULT_STORE_VIEW, $german]);
        $this->service(Translations::class)->saveTranslate('All %1', 'Alle %1', 'de_DE', $german);

        $answer = $this->read(self::CATALOGUE . '/id/' . $menu->getId() . '/storeId/' . $german);

        self::assertSame('Alle %1', $this->at($answer, 'categoryLink'), 'whatever language the admin works in');
    }

    /**
     * The id of a fixture the test made
     *
     * @param string $name
     * @return int
     */
    private function fixtureId(string $name): int
    {
        $fixture = DataFixtureStorageManager::getStorage()->get($name);
        self::assertInstanceOf(AbstractModel::class, $fixture, $name);
        $id = $fixture->getId();
        self::assertIsNumeric($id);

        return (int) $id;
    }

    /**
     * A service of the shop, from the container
     *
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
