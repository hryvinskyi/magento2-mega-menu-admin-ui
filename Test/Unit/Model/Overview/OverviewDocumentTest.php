<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\MenuFactoryFake;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LiveMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\MenuCourse;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\MenuDesk;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\NowShown;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\OverviewDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopFronts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopSetup;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShownMenus;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Config\MenuSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Config\VersionKeepingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Which store views the page shows, whose menu each of them has, and which menu the page is about
 */
class OverviewDocumentTest extends TestCase
{
    private const SWITCHED_OFF = 4;
    private const NEVER_PUBLISHED = 9;
    private const NOT_LIVE = 5;

    /**
     * A store view shows its own header unless the module is on there and the menu placed in it was published; a
     * store view that is not active is not shown at all
     */
    public function testEachStoreViewHasTheMenuItsVisitorsAreGiven(): void
    {
        $page = $this->document()->build(null, null);

        self::assertSame(
            [[1, 'Main'], [2, 'Outlet'], [3, null], [self::SWITCHED_OFF, null]],
            array_map(
                fn (mixed $view): array => [$this->at($view, 'id'), $this->at($view, 'menu', 'name')],
                (array)$page['views']
            )
        );
        self::assertSame(
            [3, self::SWITCHED_OFF],
            array_map(fn (mixed $shop): mixed => $this->at($shop, 'id'), (array)$page['shops']),
            'Only a store view with its theme\'s own header needs that header drawn.'
        );
        self::assertSame(
            [1, 7, true],
            [$page['store'], $this->at($page, 'menu', 'id'), $this->at($page, 'menu', 'placed')]
        );
    }

    /**
     * What the address asks for, and the store view, the menu and whether it is shown there, that the page then has
     *
     * @return array<string, array{int|null, int|null, int|null, int|null, bool|null}>
     */
    public static function requests(): array
    {
        return [
            'a store view: the menu in its header' => [2, null, 2, 8, true],
            'a store view without one: the menu that waits to be published there' => [3, null, 3, 9, false],
            'a menu shown somewhere else' => [1, 8, 1, 8, false],
            'a store view that is not active' => [self::NOT_LIVE, null, null, null, null],
            'a menu the shop does not have' => [1, 99, null, null, null],
        ];
    }

    #[DataProvider('requests')]
    public function testThePageIsAboutWhatItsAddressAsksFor(
        ?int $store,
        ?int $menu,
        ?int $shownStore,
        ?int $shownMenu,
        ?bool $placed
    ): void {
        $page = $this->document()->build($store, $menu);

        self::assertSame(
            [$shownStore, $shownMenu, $placed],
            [$page['store'], $this->at($page, 'menu', 'id'), $this->at($page, 'menu', 'placed')]
        );
    }

    /**
     * What the document says at a place
     *
     * @param mixed $value
     * @param string ...$path
     * @return mixed Null where it says nothing
     */
    private function at(mixed $value, string ...$path): mixed
    {
        foreach ($path as $key) {
            $value = is_array($value) ? $value[$key] ?? null : null;
        }

        return $value;
    }

    /**
     * @return OverviewDocument
     */
    private function document(): OverviewDocument
    {
        $views = $this->createStub(StoreViews::class);
        $views->method('all')->willReturn(array_map(
            static fn (int $id): array => [
                'id' => $id, 'name' => 'View ' . $id, 'theme' => null, 'active' => $id !== self::NOT_LIVE,
            ],
            [1 => 1, 2 => 2, 3 => 3, self::SWITCHED_OFF => self::SWITCHED_OFF, self::NOT_LIVE => self::NOT_LIVE]
        ));
        $views->method('defaultId')->willReturn(1);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn([
            $this->menu(7, 'Main', [1, self::SWITCHED_OFF]), $this->menu(8, 'Outlet', [2]),
            $this->menu(self::NEVER_PUBLISHED, 'New', [3]),
        ]);
        $enabled = $this->createStub(MenuSwitchInterface::class);
        $enabled->method('isEnabled')->willReturnCallback(static fn (int $id): bool => $id !== self::SWITCHED_OFF);
        $headers = $this->createStub(HeaderPlacementInterface::class);
        $headers->method('menuIdOf')->willReturnMap([
            [1, 7], [2, 8], [3, self::NEVER_PUBLISHED], [self::SWITCHED_OFF, 7], [self::NOT_LIVE, 7],
        ]);
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('liveAt')->willReturnCallback(static fn (int $menuId) =>
            $menuId === self::NEVER_PUBLISHED ? null : ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00'));
        $fronts = $this->createStub(ShopFronts::class);
        $fronts->method('of')->willReturnCallback(static fn (int $id): array => ['id' => $id]);

        return new OverviewDocument(
            new ShownMenus($views, $menus, $enabled, $headers, $schedule),
            $views,
            new HeaderState(),
            new ZonedClocks('2026-11-18 09:00:00'),
            new MenuCourse($schedule),
            $this->createStub(LiveMenu::class),
            $this->createStub(NowShown::class),
            $this->createStub(MenuDesk::class),
            $fronts,
            $this->createStub(ShopSetup::class),
            $this->createStub(VersionKeepingInterface::class)
        );
    }

    /**
     * @param int $id
     * @param string $name
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    private function menu(int $id, string $name, array $storeIds): MenuInterface
    {
        return (new MenuFactoryFake())->menu($id, 'code', $name, 'header', $storeIds, '2026-11-01 00:00:00', 'admin');
    }
}
