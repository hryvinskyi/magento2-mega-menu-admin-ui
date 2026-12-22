<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuStanding;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreHeaders;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\VisibleSwitches;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The next switch an admin is told about is the first one a visitor will see
 */
class VisibleSwitchesTest extends TestCase
{
    private const NOW = '2026-11-18 09:42:00';
    private const SHOWN = 1;
    private const PLACED_NOWHERE = 2;
    private const NEVER_PUBLISHED = 3;
    private const IN_A_DISABLED_VIEW = 4;
    private const COMES_BACK = 5;
    private const OPEN_VIEW = 1;
    private const DISABLED_VIEW = 2;

    /**
     * @return array<string, array{list<int>, string|null}>
     */
    public static function schedules(): array
    {
        return [
            'nothing is scheduled' => [[], null],
            'menus nobody is shown switch first' => [
                [self::PLACED_NOWHERE, self::IN_A_DISABLED_VIEW, self::SHOWN], 'Menu 1',
            ],
            'the first publication of a menu places it in an open store view' => [
                [self::NEVER_PUBLISHED, self::SHOWN], 'Menu 3',
            ],
            'a publication places a menu that is shown nowhere in an open store view' => [
                [self::PLACED_NOWHERE, self::COMES_BACK, self::SHOWN], 'Menu 5',
            ],
            'only menus nobody is shown switch' => [[self::PLACED_NOWHERE, self::IN_A_DISABLED_VIEW], null],
        ];
    }

    /**
     * @param list<int> $scheduled The menus that switch, soonest first
     * @param string|null $expected The menu whose switch is told
     */
    #[DataProvider('schedules')]
    public function testTheNextSwitchIsTheFirstOneOfAMenuVisitorsAreOrWillBeShown(
        array $scheduled,
        ?string $expected
    ): void {
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn([
            $this->menu(self::SHOWN, [self::OPEN_VIEW]),
            $this->menu(self::PLACED_NOWHERE, []),
            $this->menu(self::NEVER_PUBLISHED, [self::OPEN_VIEW]),
            $this->menu(self::IN_A_DISABLED_VIEW, [self::DISABLED_VIEW]),
            $this->menu(self::COMES_BACK, []),
        ]);
        $places = [
            self::PLACED_NOWHERE => [],
            self::NEVER_PUBLISHED => [self::OPEN_VIEW],
            self::IN_A_DISABLED_VIEW => [self::DISABLED_VIEW],
            self::COMES_BACK => [self::OPEN_VIEW],
        ];
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('upcoming')->willReturn(array_map(
            fn (int $menuId): SwitchInterface => $this->createConfiguredStub(
                SwitchInterface::class,
                [
                    'getMenuId' => $menuId,
                    'isStart' => true,
                    'getVersion' => $this->publication($places[$menuId] ?? null),
                ]
            ),
            $scheduled
        ));
        $schedule->method('liveAt')->willReturnCallback(
            fn (int $menuId): ?VersionInterface => $menuId === self::NEVER_PUBLISHED
                ? null
                : $this->createStub(VersionInterface::class)
        );
        $views = $this->createStub(StoreViews::class);
        $views->method('all')->willReturn([
            self::OPEN_VIEW => ['id' => self::OPEN_VIEW, 'name' => 'Open', 'theme' => null, 'active' => true],
            self::DISABLED_VIEW => ['id' => self::DISABLED_VIEW, 'name' => 'Shut', 'theme' => null, 'active' => false],
        ]);
        $placed = $this->createStub(HeaderPlacementInterface::class);
        $placed->method('menuIdOf')->willReturnMap([
            [self::OPEN_VIEW, self::SHOWN], [self::DISABLED_VIEW, self::IN_A_DISABLED_VIEW],
        ]);
        $visible = new VisibleSwitches(
            $menus,
            $schedule,
            $views,
            new StoreHeaders($placed, $this->createConfiguredStub(MenuSwitchInterface::class, ['isEnabled' => true])),
            new MenuStanding(new PlainDates())
        );

        self::assertSame($expected, $visible->next(self::NOW)['menu'] ?? null);
    }

    /**
     * @param list<int>|null $storeIds Where it places its menu; null for a version that places nothing
     * @return VersionInterface
     */
    private function publication(?array $storeIds): VersionInterface
    {
        return $this->createConfiguredStub(VersionInterface::class, [
            'getUnappliedPlacement' => $storeIds === null ? null : $this->createConfiguredStub(
                MenuPlacementInterface::class,
                ['getStoreIds' => $storeIds]
            ),
        ]);
    }

    /**
     * @param int $id
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    private function menu(int $id, array $storeIds): MenuInterface
    {
        return $this->createConfiguredStub(MenuInterface::class, [
            'getId' => $id,
            'getName' => 'Menu ' . $id,
            'getPlace' => MenuInterface::PLACE_HEADER,
            'getStoreIds' => $storeIds,
        ]);
    }
}
