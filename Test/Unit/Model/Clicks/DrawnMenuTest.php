<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\DrawnMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarFonts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LivePreview;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenSubmenuInterface;
use PHPUnit\Framework\TestCase;

class DrawnMenuTest extends TestCase
{
    public function testTheFrameDrawsTheFirstStoreViewAndItsItemsThatOpenForAGuest(): void
    {
        $drawn = $this->drawn([
            3 => ['7' => WrittenSubmenuInterface::PANEL, 'sale' => null, 'about' => WrittenSubmenuInterface::DROPDOWN],
            1 => ['other' => WrittenSubmenuInterface::TABS],
        ]);

        self::assertSame([
            'address' => 'https://shop.test/3',
            'items' => [['key' => '7', 'kind' => 'panel'], ['key' => 'about', 'kind' => 'dropdown']],
        ], $drawn['map']);
    }

    public function testEveryStoreViewWithAKnownBarHasItMeasured(): void
    {
        $drawn = $this->drawn([3 => [], 1 => [], 2 => []]);

        self::assertSame([3, 1], array_column($drawn['bars'], 'view'));
        self::assertSame(['Font of all three'], array_column($drawn['fonts'], 'fontFamily'));
    }

    public function testAMenuThatNoStoreViewShowsIsNotDrawn(): void
    {
        self::assertSame(['map' => null, 'bars' => [], 'fonts' => []], $this->drawn([]));
    }

    /**
     * Draw a menu read in some store views; the theme of store view 2 has no known bar
     *
     * @param array<int, array<array-key, string|null>> $views Store view => the items a guest is given, each with the
     *     kind of its submenu
     * @return array{
     *     map: array{address: string|null, items: list<array{key: string, kind: string}>}|null,
     *     bars: list<array<string, mixed>>,
     *     fonts: list<array<string, mixed>>
     * }
     */
    private function drawn(array $views): array
    {
        $reads = [];
        foreach ($views as $view => $items) {
            $reads[$view] = [
                'version' => $this->createStub(VersionInterface::class),
                'menu' => $this->menu(['hidden from guests' => WrittenSubmenuInterface::PANEL]),
                'guest' => $this->menu($items), 'day' => '2026-11-18',
            ];
        }
        $previews = $this->createStub(LivePreview::class);
        $previews->method('of')->willReturnCallback(fn (MenuInterface $menu, array $asked): array => [
            'content' => $this->createStub(DraftContentInterface::class), 'token' => 't',
            'addresses' => array_combine(
                array_keys($asked),
                array_map(static fn (int $view): string => 'https://shop.test/' . $view, array_keys($asked))
            ),
        ]);
        $measures = $this->createStub(BarMeasures::class);
        $measures->method('of')->willReturnCallback(static fn (WrittenMenuInterface $menu, int $view): ?array =>
            $view === 2 ? null : [
                'view' => $view, 'campaign' => null, 'font' => '', 'viewport' => 0, 'room' => 0, 'gap' => 0,
                'entries' => [],
            ]);
        $fonts = $this->createStub(BarFonts::class);
        $fonts->method('of')->willReturnMap([
            [[], []],
            [[3, 1], []],
            [[3, 1, 2], [['fontFamily' => 'Font of all three', 'fontUrl' => null, 'weight' => 600]]],
        ]);

        return (new DrawnMenu($previews, $measures, $fonts))->of(
            $this->createStub(MenuInterface::class),
            $reads,
            new \DateTimeImmutable('2026-11-18 10:42:00 UTC')
        );
    }

    /**
     * @param array<array-key, string|null> $items
     * @return WrittenMenuInterface
     */
    private function menu(array $items): WrittenMenuInterface
    {
        $entries = [];
        foreach ($items as $key => $kind) {
            $entries[] = $this->createConfiguredStub(WrittenEntryInterface::class, [
                'getKey' => (string)$key,
                'getSubmenu' => $kind === null
                    ? null
                    : $this->createConfiguredStub(WrittenSubmenuInterface::class, ['getKind' => $kind]),
            ]);
        }

        return $this->createConfiguredStub(WrittenMenuInterface::class, ['getEntries' => $entries]);
    }
}
