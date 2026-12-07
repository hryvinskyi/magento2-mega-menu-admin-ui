<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Menus;

use Hryvinskyi\MegaMenu\Model\Written\WrittenHeadsInterface;
use Hryvinskyi\MegaMenu\Model\Written\WrittenStorageInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuCacheTagsInterface;
use Magento\Framework\App\Cache\Type\Block;
use Magento\Framework\App\CacheInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

/**
 * Looking at the list of menus changes nothing a visitor is served
 *
 * A live menu with no written menu for the store view it serves is a row like any other: its bar comes from its
 * draft, as the row says it does for a menu that is not live. Nothing is written for the storefront and no page of
 * that store view is thrown away, whoever opens the page and however often.
 */
#[AppArea('adminhtml'), DbIsolation(true)]
class MenuBarTest extends TestCase
{
    private const STORE_VIEW = 1;
    private const CACHED_PAGE = 'mega_menu_test_menus_page_of_the_store_view';

    protected function tearDown(): void
    {
        self::service(CacheInterface::class)->remove(self::CACHED_PAGE);
    }

    public function testAskingForThePagesDocumentWritesNoMenuAndThrowsNoPageAway(): void
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::STORE_VIEW]);
        ShopMenus::draft($menu->getId(), ['Bags' => [], 'Sale' => []]);
        ShopMenus::publish($menu->getId());
        ShopMenus::draft($menu->getId(), ['Bags' => [], 'Journal' => []]);
        self::service(WrittenStorageInterface::class)->delete($menu->getId(), self::STORE_VIEW);
        $this->cacheAPageOfTheStoreView($menu->getId());

        $document = self::service(MenusDocument::class)->build();

        self::assertSame(
            [
                [['title' => 'Bags'], ['title' => 'Journal']],
                null,
                'kept',
            ],
            [
                $document['menus'][0]['bar'] ?? null,
                self::service(WrittenHeadsInterface::class)->head($menu->getId(), self::STORE_VIEW),
                self::service(CacheInterface::class)->load(self::CACHED_PAGE),
            ]
        );
    }

    /**
     * Keep something under the tag every page of the store view carries while a menu of its header is written
     *
     * @param int $menuId
     * @return void
     */
    private function cacheAPageOfTheStoreView(int $menuId): void
    {
        $tags = self::service(MenuCacheTagsInterface::class);
        self::service(CacheInterface::class)->save(
            'kept',
            self::CACHED_PAGE,
            [
                $tags->ofHeader(self::STORE_VIEW),
                $tags->ofMenu($menuId),
                $tags->ofSubmenus($menuId),
                Block::CACHE_TAG,
            ]
        );
    }

    /**
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private static function service(string $type): object
    {
        $service = Bootstrap::getObjectManager()->get($type);
        if (!$service instanceof $type) {
            throw new \LogicException($type . ' is not bound in the test application.');
        }

        return $service;
    }
}
