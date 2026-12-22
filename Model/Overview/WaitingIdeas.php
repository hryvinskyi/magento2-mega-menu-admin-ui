<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;

/**
 * The suggestions that wait for an answer in every store view a menu serves
 *
 * @phpstan-import-type Item from SuggestionsInterface
 * @phpstan-type IdeaShape array{action: string, count: int, view: string|null, name: string|null}
 * @phpstan-type IdeasShape array{own: int, drafted: int, store: int, kinds: list<IdeaShape>}
 * @phpstan-type FixShape array{view: int, kind: string, part: string, current: string, proposed: string}
 */
class WaitingIdeas
{
    /** What is about the wording of one store view, so it is told with that store view */
    private const WORDINGS = ['title', 'translation'];

    /** What is about one panel, so it is told with that panel */
    private const PANELS = ['regroup'];

    /** What can take room out of a bar */
    private const NARROWING = ['move', 'title'];

    /**
     * @param SuggestionsInterface $suggestions
     * @param StoreViews $stores
     */
    public function __construct(
        private readonly SuggestionsInterface $suggestions,
        private readonly StoreViews $stores
    ) {
    }

    /**
     * Count what waits, and pick out what could make a bar narrower
     *
     * @param int $menuId
     * @return array{ideas: IdeasShape|null, fixes: list<FixShape>} `ideas`: how many come from the shop's own
     *     numbers, how many a model drafted and what those are about, and the first store view with any; null when
     *     nothing waits
     */
    public function of(int $menuId): array
    {
        $views = $this->stores->all();
        $own = $drafted = 0;
        $first = null;
        $kinds = $fixes = [];
        foreach ($this->suggestions->storeIdsOf($menuId) as $storeId) {
            foreach ($this->suggestions->review($menuId, $storeId)['items'] as $item) {
                $first ??= $storeId;
                if (in_array($item['action'], self::NARROWING, true)) {
                    $fixes[] = $this->fix($item, $storeId);
                }
                if (!$item['ai']) {
                    ++$own;
                    continue;
                }
                ++$drafted;
                $view = in_array($item['action'], self::WORDINGS, true) ? $views[$storeId]['name'] ?? null : null;
                $name = in_array($item['action'], self::PANELS, true) ? $item['location'] : null;
                $key = $item['action'] . '|' . $view . '|' . $name;
                $kinds[$key] ??= ['action' => $item['action'], 'count' => 0, 'view' => $view, 'name' => $name];
                ++$kinds[$key]['count'];
            }
        }

        return [
            'ideas' => $first === null ? null : [
                'own' => $own, 'drafted' => $drafted, 'store' => $first, 'kinds' => array_values($kinds),
            ],
            'fixes' => $fixes,
        ];
    }

    /**
     * A suggestion that takes room out of a bar
     *
     * @param Item $item
     * @param int $storeId
     * @return FixShape
     */
    private function fix(array $item, int $storeId): array
    {
        return [
            'view' => $storeId,
            'kind' => $item['action'],
            'part' => $item['target'],
            'current' => $item['current'],
            'proposed' => $item['proposed'],
        ];
    }
}
