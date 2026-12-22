<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StoreSelection;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionStoreView;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Magento\Framework\App\RequestInterface;
use PHPUnit\Framework\TestCase;

class VersionStoreViewTest extends TestCase
{
    public function testTheFirstViewOfTheMenuWinsAndAnUnplacedMenuUsesTheShopDefault(): void
    {
        $stores = $this->createStub(StoreViews::class);
        $stores->method('defaultId')->willReturn(1);
        $view = new VersionStoreView($stores, new StoreSelection($this->createStub(RequestInterface::class)));
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getStoreIds')->willReturn([7, 3], []);

        self::assertSame(7, $view->of($menu)['storeId']);
        self::assertSame(1, $view->of($menu)['storeId']);
    }

    public function testPreviewsFollowTheSelectedViewOnlyWhileTheMenuServesIt(): void
    {
        $request = $this->createStub(RequestInterface::class);
        $request->method('getParam')->willReturnMap([['store', null, '3']]);
        $view = new VersionStoreView($this->createStub(StoreViews::class), new StoreSelection($request));
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getStoreIds')->willReturn([7, 3], [7, 4]);

        self::assertSame(['storeId' => 3, 'selectedStore' => 3], $view->of($menu));
        self::assertSame(['storeId' => 7, 'selectedStore' => null], $view->of($menu));
    }
}
