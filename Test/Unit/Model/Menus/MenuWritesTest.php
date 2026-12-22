<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStarter;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuWrites;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuManagementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * Deleting a menu names the store views that show the theme's own menu from then on: those whose header it held and
 * whose visitors saw it
 */
class MenuWritesTest extends TestCase
{
    private const MENU = 7;

    public function testDeletingAMenuNamesOnlyTheStoreViewsWhoseVisitorsSawIt(): void
    {
        $menus = $this->createConfiguredStub(MenuRepositoryInterface::class, [
            'get' => $this->createConfiguredStub(MenuInterface::class, ['getId' => self::MENU]),
        ]);
        $document = $this->createConfiguredStub(MenusDocument::class, ['build' => ['headers' => [
            ['id' => 1, 'name' => 'English', 'active' => true, 'enabled' => true],
            ['id' => 2, 'name' => 'Disabled', 'active' => false, 'enabled' => true],
            ['id' => 3, 'name' => 'Switched off', 'active' => true, 'enabled' => false],
            ['id' => 4, 'name' => 'Never held', 'active' => true, 'enabled' => true],
        ]]]);
        $writes = new MenuWrites(
            $this->createConfiguredStub(MenuRequest::class, ['menuId' => self::MENU]),
            $this->createStub(MenuManagementInterface::class),
            $menus,
            $this->createConfiguredStub(HeaderPlacementInterface::class, ['storeIdsOf' => [1, 2, 3]]),
            $document,
            $this->createConfiguredStub(SignedInAdmin::class, ['userName' => 'anna']),
            $this->createStub(MenuStarter::class)
        );

        self::assertSame(['English'], $writes->delete(['id' => self::MENU])['stores']);
    }
}
