<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use PHPUnit\Framework\TestCase;

/**
 * What the editor is told before it publishes: each store view whose header the menu would take, and the menu that
 * shows in that header now
 *
 * A store view whose header nothing of this module shows, and one whose header this very menu already shows, lose
 * no menu: only another menu does, and it is named, because a person must not learn after the fact that their
 * publish took a header from somewhere else.
 */
class HeaderTakeoverTest extends TestCase
{
    private const MENU = 7;
    private const OTHER_MENU = 9;
    private const NOBODY_HOLDS_IT = 1;
    private const ANOTHER_MENU_HOLDS_IT = 2;
    private const THIS_MENU_HOLDS_IT = 3;

    public function testEachStoreViewTakenNamesTheOtherMenuThatLosesItsHeaderAndOnlyThat(): void
    {
        $outlook = $this->createStub(PublishingOutlookInterface::class);
        $outlook->method('headersTakenBy')->willReturn([
            self::NOBODY_HOLDS_IT,
            self::ANOTHER_MENU_HOLDS_IT,
            self::THIS_MENU_HOLDS_IT,
        ]);
        $headers = $this->createStub(HeaderPlacementInterface::class);
        $headers->method('menuIdOf')->willReturnMap([
            [self::NOBODY_HOLDS_IT, null],
            [self::ANOTHER_MENU_HOLDS_IT, self::OTHER_MENU],
            [self::THIS_MENU_HOLDS_IT, self::MENU],
        ]);

        $takeover = new HeaderTakeover($outlook, $headers, $this->menus('Trade menu'));

        self::assertSame(
            [
                ['storeId' => self::NOBODY_HOLDS_IT, 'heldBy' => null],
                [
                    'storeId' => self::ANOTHER_MENU_HOLDS_IT,
                    'heldBy' => ['id' => self::OTHER_MENU, 'name' => 'Trade menu'],
                ],
                ['storeId' => self::THIS_MENU_HOLDS_IT, 'heldBy' => null],
            ],
            $takeover->of(self::MENU)
        );
    }

    /**
     * The shop's menus, every one of them named the same
     *
     * @param string $name
     * @return MenuRepositoryInterface
     */
    private function menus(string $name): MenuRepositoryInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getName')->willReturn($name);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturn($menu);

        return $menus;
    }
}
