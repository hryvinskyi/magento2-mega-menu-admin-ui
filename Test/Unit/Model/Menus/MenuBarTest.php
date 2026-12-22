<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuBar;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftBarInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The bar a row shows is the one visitors are given; a menu they are not given shows the bar they would be, and a
 * published version that has not reached the storefront is told apart
 */
class MenuBarTest extends TestCase
{
    private const MENU = 7;
    private const DEFAULT_STORE_VIEW = 1;
    private const NOW = '2026-11-18 09:42:00';
    private const LIVE_VERSION = 42;

    /**
     * Whether a version is in effect, the store views the menu is placed in, those that show it, the store views
     * with a written copy, and the bar the row then shows
     *
     * @return array<string, array{bool, list<int>, list<int>, list<int>, string}>
     */
    public static function bars(): array
    {
        return [
            'never published: the draft, for the first store view it is placed in' => [false, [2, 1], [], [], 'draft 2'],
            'never published and placed nowhere: the draft, for the default store view' => [
                false, [], [], [], 'draft ' . self::DEFAULT_STORE_VIEW,
            ],
            'shown: what the first store view that shows it was given' => [true, [1, 2], [2], [1, 2], 'written 2'],
            'shown, and the first store view was given nothing yet: what the next one was' => [
                true, [2, 1], [2, 1], [1], 'written 1',
            ],
            'shown, and nothing written yet: what is due there' => [true, [2], [2], [], 'due 2'],
            'published and shown nowhere: what is due, never an old copy' => [true, [2], [], [2], 'due 2'],
            'published and placed nowhere: what is due in the default store view' => [
                true, [], [], [], 'due ' . self::DEFAULT_STORE_VIEW,
            ],
        ];
    }

    /**
     * @param bool $published
     * @param list<int> $placed
     * @param list<int> $shownIn
     * @param list<int> $written
     * @param string $title
     * @return void
     */
    #[DataProvider('bars')]
    public function testTheBarIsTheOneVisitorsAreGivenOrWouldBe(
        bool $published,
        array $placed,
        array $shownIn,
        array $written,
        string $title
    ): void {
        $copies = [];
        foreach ($written as $storeId) {
            $copies[$storeId] = [self::LIVE_VERSION, 'same'];
        }

        $bar = $this->bar($copies)->of(
            $this->menu($placed),
            $published ? $this->live() : null,
            self::DEFAULT_STORE_VIEW,
            self::NOW,
            $shownIn
        );

        self::assertSame([['title' => $title], ['title' => 'Bags']], $bar['bar']);
    }

    /**
     * The copy each store view was given (the version it was written from, and whether what is due reads the same)
     * and whether the live version is still on its way
     *
     * @return array<string, array{array<int, array{int, string}>, bool}>
     */
    public static function copies(): array
    {
        return [
            'written from the version before, and what is due reads otherwise' => [[1 => [41, 'other']], true],
            'written from the version before, and what is due reads the same' => [[1 => [41, 'same']], false],
            'written from the live version, and the catalogue has moved on since' => [
                [1 => [self::LIVE_VERSION, 'other']], false,
            ],
            'one store view has it, the next one has not' => [
                [1 => [self::LIVE_VERSION, 'same'], 2 => [41, 'other']], true,
            ],
            'nothing is written yet' => [[], false],
        ];
    }

    /**
     * @param array<int, array{int, string}> $copies
     * @param bool $waiting
     * @return void
     */
    #[DataProvider('copies')]
    public function testAPublishedVersionIsOnItsWayWhileAStoreViewShowsTheOneBefore(array $copies, bool $waiting): void
    {
        $bar = $this->bar($copies)->of($this->menu([1, 2]), $this->live(), 1, self::NOW, [1, 2]);

        self::assertSame($waiting, $bar['waiting']);
    }

    /**
     * @param array<int, array{int, string}> $copies
     * @return MenuBar
     */
    private function bar(array $copies): MenuBar
    {
        $lookup = $this->createStub(WrittenMenuLookupInterface::class);
        $lookup->method('writtenMenuOf')->willReturnCallback(
            fn (int $menuId, int $storeId): ?WrittenMenuInterface => isset($copies[$storeId])
                ? $this->written('written ' . $storeId, $copies[$storeId][1])
                : null
        );
        $drafts = $this->createStub(DraftBarInterface::class);
        $drafts->method('barOf')->willReturnCallback(
            fn (int $menuId, int $storeId): array => $this->entries('draft ' . $storeId)
        );
        $scheduled = $this->createStub(ScheduledMenuInterface::class);
        $scheduled->method('at')->willReturnCallback(
            fn (MenuInterface $menu, int $storeId, string $instant): ?array => $instant === self::NOW
                ? ['version' => $this->live(), 'menu' => $this->written('due ' . $storeId, 'same')]
                : null
        );
        $versions = $this->createStub(ClickVersionInterface::class);
        $versions->method('current')->willReturnCallback(
            static fn (int $menuId, int $storeId): ?int => $copies[$storeId][0] ?? null
        );

        return new MenuBar($lookup, $drafts, $scheduled, new HeaderState(), $versions);
    }

    /**
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    private function menu(array $storeIds): MenuInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(self::MENU);
        $menu->method('getStoreIds')->willReturn($storeIds);

        return $menu;
    }

    /**
     * @return VersionInterface
     */
    private function live(): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn(self::LIVE_VERSION);

        return $version;
    }

    /**
     * @param string $title
     * @param string $barHash
     * @return WrittenMenuInterface
     */
    private function written(string $title, string $barHash): WrittenMenuInterface
    {
        $head = $this->createStub(WrittenHeadInterface::class);
        $head->method('getBarHash')->willReturn($barHash);
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getHead')->willReturn($head);
        $menu->method('getEntries')->willReturn($this->entries($title));

        return $menu;
    }

    /**
     * @param string $title
     * @return list<WrittenEntryInterface>
     */
    private function entries(string $title): array
    {
        return array_map(function (string $one): WrittenEntryInterface {
            $entry = $this->createStub(WrittenEntryInterface::class);
            $entry->method('getTitle')->willReturn($one);

            return $entry;
        }, [$title, 'Bags']);
    }
}
