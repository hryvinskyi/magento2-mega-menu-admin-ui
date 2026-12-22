<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarFonts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\GuestMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LivePreview;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;

/**
 * The live menu for the page to draw: where the shop draws it for a guest, and its bars for a browser to measure
 *
 * One store view is drawn, the first of those that show the menu. The bar of every one of them is measured, because
 * each has titles and room of its own.
 *
 * @phpstan-import-type ReadShape from GuestMenu
 * @phpstan-import-type BarShape from BarMeasures
 * @phpstan-import-type FontShape from BarFonts
 * @phpstan-type OpeningShape array{key: string, kind: string}
 * @phpstan-type MapShape array{address: string|null, items: list<OpeningShape>}
 * @phpstan-type DrawnShape array{map: MapShape|null, bars: list<BarShape>, fonts: list<FontShape>}
 */
class DrawnMenu
{
    /**
     * @param LivePreview $previews
     * @param BarMeasures $measures
     * @param BarFonts $fonts
     */
    public function __construct(
        private readonly LivePreview $previews,
        private readonly BarMeasures $measures,
        private readonly BarFonts $fonts
    ) {
    }

    /**
     * Prepare the menu for the page
     *
     * @param MenuInterface $menu
     * @param array<int,ReadShape> $reads Store view id → the menu as it is live there
     * @param \DateTimeImmutable $now
     * @return DrawnShape `items` are the items of the bar a submenu opens under, each by the key its clicks are
     *     counted for; `address` is null in a shop in which nothing draws a preview; `map` is null when no store view
     *     shows the menu
     */
    public function of(MenuInterface $menu, array $reads, \DateTimeImmutable $now): array
    {
        $first = array_key_first($reads);
        $bars = [];
        foreach ($reads as $storeId => $read) {
            $bars[] = $this->measures->of($read['guest'], $storeId);
        }

        return [
            'map' => $first === null ? null : $this->map($menu, $first, $reads[$first], $now),
            'bars' => array_values(array_filter($bars, static fn (?array $bar): bool => $bar !== null)),
            'fonts' => $this->fonts->of(array_keys($reads)),
        ];
    }

    /**
     * The menu of one store view, and the items of its bar that open
     *
     * @param MenuInterface $menu
     * @param int $storeId
     * @param ReadShape $read
     * @param \DateTimeImmutable $now
     * @return MapShape|null
     */
    private function map(MenuInterface $menu, int $storeId, array $read, \DateTimeImmutable $now): ?array
    {
        $preview = $this->previews->of($menu, [$storeId => $read], $now->format('Y-m-d H:i:s'));
        if ($preview === null) {
            return null;
        }
        $items = [];
        foreach ($read['guest']->getEntries() as $entry) {
            $submenu = $entry->getSubmenu();
            if ($submenu !== null) {
                $items[] = ['key' => $entry->getKey(), 'kind' => $submenu->getKind()];
            }
        }

        return ['address' => $preview['addresses'][$storeId] ?? null, 'items' => $items];
    }
}
