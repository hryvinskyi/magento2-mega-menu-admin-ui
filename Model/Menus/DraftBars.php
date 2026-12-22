<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarFonts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuApi\Api\Check\WrittenMenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Psr\Log\LoggerInterface;

/**
 * The bars of every menu's saved draft, for the Menus page to find those that take a second line, and how much of
 * what only the written draft shows needs a look
 *
 * How wide a title is only a browser knows, so nothing here says whether a bar wraps. Each draft is described for the
 * store views it is checked for, and is written whole: whether a title has a button beside it depends on what opens
 * under it. That costs a page of the storefront for each store view, so the page asks for it once its list is drawn,
 * and the checks that read a written menu run over the drafts written here.
 *
 * A draft that cannot be written is logged and left out, and the other menus are still described.
 *
 * @phpstan-import-type BarShape from BarMeasures
 * @phpstan-import-type FontShape from BarFonts
 * @phpstan-type DraftBarsShape array{id: int, bars: list<BarShape>, warnings: int}
 */
class DraftBars
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param MenuVersionsInterface $versions
     * @param CheckedStoreViews $storeViews
     * @param DraftMenuInterface $drafts
     * @param GroupBars $groupBars
     * @param BarFonts $fonts
     * @param WrittenMenuChecksInterface $checks
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly MenuVersionsInterface $versions,
        private readonly CheckedStoreViews $storeViews,
        private readonly DraftMenuInterface $drafts,
        private readonly GroupBars $groupBars,
        private readonly BarFonts $fonts,
        private readonly WrittenMenuChecksInterface $checks,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Describe the bars of every menu's draft, with the fonts to measure them in, and count what needs a look
     *
     * @return array{menus: list<DraftBarsShape>, fonts: list<FontShape>} `warnings`: how many findings of the checks
     *     of the written menu are not ok
     */
    public function all(): array
    {
        $described = [];
        $storeIds = [];
        foreach ($this->menus->getList() as $menu) {
            try {
                $written = $this->written($menu);
                $bars = $this->barsOf($written);
                $warnings = $this->warningsIn($written);
            } catch (\Throwable $failure) {
                $this->logger->error(
                    'The bar of a draft could not be described.',
                    ['menu' => $menu->getId(), 'exception' => $failure]
                );
                continue;
            }
            $described[] = ['id' => $menu->getId(), 'bars' => $bars, 'warnings' => $warnings];
            array_push($storeIds, ...array_column($bars, 'view'));
        }

        return ['menus' => $described, 'fonts' => $this->fonts->of(array_values(array_unique($storeIds)))];
    }

    /**
     * Describe the bars of one menu's draft, with the fonts to measure them in
     *
     * @param int $menuId
     * @return array{bars: list<BarShape>, fonts: list<FontShape>}
     * @throws \Magento\Framework\Exception\LocalizedException When there is no such menu, or the customer groups
     *     cannot be read
     * @throws \JsonException When a text of the draft cannot be encoded
     */
    public function ofMenu(int $menuId): array
    {
        $bars = $this->barsOf($this->written($this->menus->get($menuId)));

        return ['bars' => $bars, 'fonts' => $this->fonts->of(array_values(array_unique(array_column($bars, 'view'))))];
    }

    /**
     * A menu's draft as each store view it is checked for shows it
     *
     * @param MenuInterface $menu
     * @return array<int, WrittenMenuInterface> By store view
     * @throws \Magento\Framework\Exception\LocalizedException When the menu was removed
     * @throws \JsonException When a text of the draft cannot be encoded
     */
    private function written(MenuInterface $menu): array
    {
        $placement = $this->versions->draftOf($menu->getId())->getPlacement();
        $written = [];
        foreach ($this->storeViews->among($placement?->getStoreIds() ?? $menu->getStoreIds()) as $storeId) {
            $written[$storeId] = $this->drafts->menuOf($menu->getId(), $storeId);
        }

        return $written;
    }

    /**
     * The bars of a draft in each of its store views
     *
     * @param array<int,WrittenMenuInterface> $written By store view
     * @return list<BarShape>
     * @throws \Magento\Framework\Exception\LocalizedException When the customer groups cannot be read
     */
    private function barsOf(array $written): array
    {
        $bars = [];
        foreach ($written as $storeId => $menu) {
            array_push($bars, ...$this->groupBars->of($menu, $storeId));
        }

        return $bars;
    }

    /**
     * How much of what only a written draft shows needs a look
     *
     * @param array<int,WrittenMenuInterface> $written By store view
     * @return int
     */
    private function warningsIn(array $written): int
    {
        return count(array_filter(
            $this->checks->run(array_values($written)),
            static fn (FindingInterface $finding): bool => $finding->getTone() !== FindingTone::Ok
        ));
    }
}
