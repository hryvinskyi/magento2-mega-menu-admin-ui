<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\LoggerFake;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\CheckedStoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\DraftBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\GroupBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarFonts;
use Hryvinskyi\MegaMenuApi\Api\Check\WrittenMenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

/**
 * The bars of every menu's saved draft, for a browser to measure, with how much of what only the written draft shows
 * needs a look
 */
class DraftBarsTest extends TestCase
{
    private const MAIN = 7;
    private const BROKEN = 8;
    private const FOOTER = 9;

    public function testADraftIsDescribedForTheStoreViewsItIsCheckedForAndOneThatCannotBeWrittenIsLeftOut(): void
    {
        $logger = new LoggerFake();

        $answer = $this->bars($logger)->all();

        self::assertSame(
            [
                ['id' => self::MAIN, 'bars' => [$this->bar(1), $this->bar(3)], 'warnings' => 2],
                ['id' => self::FOOTER, 'bars' => [$this->bar(2)], 'warnings' => 1],
            ],
            $answer['menus']
        );
        self::assertSame(['Font 1', 'Font 3', 'Font 2'], array_column($answer['fonts'], 'fontFamily'));
        self::assertCount(1, $logger->entries);
    }

    public function testOneMenusDraftIsDescribedWithTheFontsOfItsOwnStoreViews(): void
    {
        $answer = $this->bars(new LoggerFake())->ofMenu(self::MAIN);

        self::assertSame([$this->bar(1), $this->bar(3)], $answer['bars']);
        self::assertSame(['Font 1', 'Font 3'], array_column($answer['fonts'], 'fontFamily'));
    }

    /**
     * The bars of a shop with three menus, the draft of one of which cannot be written
     *
     * @param LoggerFake $logger
     * @return DraftBars
     */
    private function bars(LoggerFake $logger): DraftBars
    {
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn([
            $this->menu(self::MAIN, [1]), $this->menu(self::BROKEN, [1]), $this->menu(self::FOOTER, [2]),
        ]);
        $menus->method('get')->willReturnCallback(fn (int $menuId): MenuInterface => $this->menu($menuId, [1]));
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturnCallback(
            fn (int $menuId): VersionInterface => $this->draft($menuId === self::MAIN ? [1, 3] : null)
        );
        $storeViews = $this->createStub(CheckedStoreViews::class);
        $storeViews->method('among')->willReturnArgument(0);
        $drafts = $this->createStub(DraftMenuInterface::class);
        $drafts->method('menuOf')->willReturnCallback(
            fn (int $menuId): WrittenMenuInterface => $menuId === self::BROKEN
                ? throw new \RuntimeException('The draft cannot be written.')
                : $this->createStub(WrittenMenuInterface::class)
        );
        $groupBars = $this->createStub(GroupBars::class);
        $groupBars->method('of')->willReturnCallback(
            fn (WrittenMenuInterface $menu, int $storeId): array => [$this->bar($storeId)]
        );
        $fonts = $this->createStub(BarFonts::class);
        $fonts->method('of')->willReturnCallback(static fn (array $storeIds): array => array_map(
            static fn (mixed $storeId): array => [
                'fontFamily' => 'Font ' . (is_int($storeId) ? $storeId : ''), 'fontUrl' => null, 'weight' => 600,
            ],
            array_values($storeIds)
        ));

        return new DraftBars($menus, $versions, $storeViews, $drafts, $groupBars, $fonts, $this->checks(), $logger);
    }

    /**
     * Checks that find all well once, and something to look at in the menu of each store view
     *
     * @return WrittenMenuChecksInterface
     */
    private function checks(): WrittenMenuChecksInterface
    {
        $findings = new CheckFixture();
        $checks = $this->createStub(WrittenMenuChecksInterface::class);
        $checks->method('run')->willReturnCallback(static fn (array $menus): array => [
            $findings->create('fine', FindingTone::Ok),
            ...array_map(
                static fn (): FindingInterface => $findings->create('heavy', FindingTone::Warn, 'sale'),
                array_values($menus)
            ),
        ]);

        return $checks;
    }

    /**
     * @param int $id
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    private function menu(int $id, array $storeIds): MenuInterface
    {
        return $this->createConfiguredStub(MenuInterface::class, ['getId' => $id, 'getStoreIds' => $storeIds]);
    }

    /**
     * @param list<int>|null $storeIds Null for a draft that names no placement
     * @return VersionInterface
     */
    private function draft(?array $storeIds): VersionInterface
    {
        return $this->createConfiguredStub(VersionInterface::class, [
            'getPlacement' => $storeIds === null
                ? null
                : $this->createConfiguredStub(MenuPlacementInterface::class, ['getStoreIds' => $storeIds]),
        ]);
    }

    /**
     * @param int $storeId
     * @return array{
     *     view: int, campaign: null, font: string, viewport: int, room: int, gap: int, entries: list<never>
     * }
     */
    private function bar(int $storeId): array
    {
        return [
            'view' => $storeId, 'campaign' => null, 'font' => 'Sans', 'viewport' => 1024, 'room' => 900, 'gap' => 30,
            'entries' => [],
        ];
    }
}
