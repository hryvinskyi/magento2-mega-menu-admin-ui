<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClicksChoice;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * A shop with the store views 1 to 3, the second of them its default, and the menus 7 and 8
 */
class ClicksChoiceTest extends TestCase
{
    public function testEveryStoreViewIsChosenWithTheDefaultOneFirst(): void
    {
        self::assertSame([2, 1, 3], $this->choose([])['stores'] ?? null);
        self::assertSame([3], $this->choose([], store: 3)['stores'] ?? null);
    }

    public function testWithoutAChoiceTheMenuIsTheOneInTheFirstOfTheseHeadersThatHasOne(): void
    {
        self::assertSame(8, $this->idOf($this->choose([1 => 7, 2 => 8])), 'The default store view comes first.');
        self::assertSame(8, $this->idOf($this->choose([3 => 8])));
        self::assertSame(7, $this->idOf($this->choose([])), 'A shop that shows no menu still has a first one.');
        self::assertSame(7, $this->idOf($this->choose([2 => 8], menu: 7)));
    }

    public function testAnAddressThatNamesWhatTheShopDoesNotHaveChoosesNothing(): void
    {
        self::assertNull($this->choose([], menu: 9));
        self::assertNull($this->choose([], store: 9));
    }

    /**
     * @param array<int, int> $headers Store view => the menu in its header
     * @param int|null $menu
     * @param int|null $store
     * @return array{menu: MenuInterface|null, menus: list<array{id: int, name: string}>, stores: list<int>}|null
     */
    private function choose(array $headers, ?int $menu = null, ?int $store = null): ?array
    {
        $views = $this->createStub(StoreViews::class);
        $views->method('all')->willReturn(array_map(
            static fn (int $id): array => ['id' => $id, 'name' => 'View ' . $id, 'theme' => null],
            [1 => 1, 2 => 2, 3 => 3]
        ));
        $views->method('defaultId')->willReturn(2);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn(array_map(
            fn (int $id): MenuInterface => $this->createConfiguredStub(
                MenuInterface::class,
                ['getId' => $id, 'getName' => 'Menu ' . $id]
            ),
            [7, 8]
        ));
        $header = $this->createStub(HeaderPlacementInterface::class);
        $header->method('menuIdOf')->willReturnCallback(static fn (int $view): ?int => $headers[$view] ?? null);

        return (new ClicksChoice($views, $menus, $header))->of($menu, $store);
    }

    /**
     * @param array{menu: MenuInterface|null, ...}|null $choice
     * @return int|null
     */
    private function idOf(?array $choice): ?int
    {
        return ($choice['menu'] ?? null)?->getId();
    }
}
