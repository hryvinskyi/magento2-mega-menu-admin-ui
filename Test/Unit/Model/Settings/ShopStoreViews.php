<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ScopeStoreViews;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;

/**
 * A shop of four store views on two websites, as the settings page finds them: English, Deutsch and Polski on the
 * first website, Trade on the second
 *
 * For a test case: the stubs come from PHPUnit's TestCase.
 */
trait ShopStoreViews
{
    /** @var int */
    private static int $english = 1;

    /** @var int */
    private static int $deutsch = 2;

    /** @var int */
    private static int $polski = 3;

    /** @var int */
    private static int $trade = 4;

    /** @var int */
    private static int $mainWebsite = 1;

    /** @var int */
    private static int $tradeWebsite = 2;

    /**
     * The store views of the scope the page shows, read from the four store views of this shop
     *
     * @param ThemeFamiliesInterface $families
     * @return ScopeStoreViews
     */
    private function scopeStoreViews(ThemeFamiliesInterface $families): ScopeStoreViews
    {
        $shop = [
            self::$english => ['English', self::$mainWebsite],
            self::$deutsch => ['Deutsch', self::$mainWebsite],
            self::$polski => ['Polski', self::$mainWebsite],
            self::$trade => ['Trade', self::$tradeWebsite],
        ];

        $list = $this->createStub(StoreViewListInterface::class);
        $list->method('all')->willReturn(array_map(
            static fn (int $id, array $view): array => ['id' => $id, 'name' => $view[0], 'home' => ''],
            array_keys($shop),
            $shop
        ));

        $manager = $this->createStub(StoreManagerInterface::class);
        $manager->method('getStore')->willReturnCallback(function (int|string $id) use ($shop): StoreInterface {
            $store = $this->createStub(StoreInterface::class);
            $store->method('getId')->willReturn((int) $id);
            $store->method('getWebsiteId')->willReturn($shop[(int) $id][1]);

            return $store;
        });

        return new ScopeStoreViews(new StoreViews($list, $families, $manager), $manager);
    }
}
