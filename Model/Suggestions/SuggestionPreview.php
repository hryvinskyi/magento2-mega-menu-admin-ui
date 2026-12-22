<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ComparisonPreviews;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

class SuggestionPreview
{
    /**
     * @param SuggestionsInterface $suggestions
     * @param MenuVersionsInterface $versions
     * @param DraftContentFactoryInterface $content
     * @param ComparisonPreviews $frames
     * @param StoreClocksInterface $clocks
     */
    public function __construct(
        private readonly SuggestionsInterface $suggestions,
        private readonly MenuVersionsInterface $versions,
        private readonly DraftContentFactoryInterface $content,
        private readonly ComparisonPreviews $frames,
        private readonly StoreClocksInterface $clocks
    ) {
    }

    /**
     * Open the affected panel in both frames.
     *
     * @param int $menu
     * @param int $store
     * @param int $generation
     * @param int $revision
     * @param string $baseKey
     * @param string $id
     * @return array{regular:?string,selected:?string,open:?string}
     */
    public function compare(int $menu, int $store, int $generation, int $revision, string $baseKey, string $id): array
    {
        $review = $this->suggestions->review($menu, $store);
        $item = array_column($review['items'], null, 'id')[$id] ?? null;
        $regroup = ($item['action'] ?? '') === 'regroup';
        $base = $regroup ? $this->versions->regularInEffect($menu) : null;
        $design = ($base ?? $this->versions->draftOf($menu))->getDesign();
        $pair = $this->suggestions->preview($menu, $store, $generation, $revision, $baseKey, $id);
        if ($design === null) {
            return ComparisonPreviews::UNAVAILABLE + ['open' => null];
        }
        $open = null;
        if ($regroup && $item !== null) {
            $target = $item['target'];
            while (($parent = $pair['before']->parentOf($target)) !== null) {
                $target = $parent->getId();
            }
            $open = $target;
        }
        return $this->frames->of(
            $menu,
            $store,
            $this->clocks->forStore($store)->now()->format('Y-m-d'),
            $this->content->create($pair['before'], $design),
            $this->content->create($pair['after'], $design)
        ) + ['open' => $open];
    }
}
