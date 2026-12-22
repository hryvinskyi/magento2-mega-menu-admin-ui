<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;

/**
 * The waiting suggestions that rest on the shop's own numbers, as the page of the numbers speaks of them
 *
 * They are those of one store view, the first asked that has any, so that a link beside them leads to them all. They
 * keep the order they are reviewed in, the strongest first.
 *
 * @phpstan-type IdeaShape array{part: string, into: string, title: string, text: string}
 */
class NumberIdeas
{
    private const MOVE = 'move';

    /**
     * @param SuggestionsInterface $suggestions
     * @param WaitingSuggestionsInterface $waiting
     */
    public function __construct(
        private readonly SuggestionsInterface $suggestions,
        private readonly WaitingSuggestionsInterface $waiting
    ) {
    }

    /**
     * Read the suggestions
     *
     * @param int $menu
     * @param list<int> $stores
     * @return array{store: int, items: list<IdeaShape>}|null For a suggestion that moves an item out of the bar,
     *     `part` is that part of the menu and `into` the name of the item it moves under; both are empty for any
     *     other. Null when nothing waits
     */
    public function of(int $menu, array $stores): ?array
    {
        $waiting = $this->waiting->byStoreView()[$menu] ?? [];
        foreach ($stores as $store) {
            $items = [];
            foreach (isset($waiting[$store]) ? $this->suggestions->review($menu, $store)['items'] : [] as $item) {
                if (!$item['ai'] && isset($item['title'])) {
                    $moves = $item['action'] === self::MOVE;
                    $items[] = [
                        'part' => $moves ? $item['target'] : '', 'into' => $moves ? $item['proposed'] : '',
                        'title' => $item['title'], 'text' => $item['reason'],
                    ];
                }
            }
            if ($items !== []) {
                return ['store' => $store, 'items' => $items];
            }
        }

        return null;
    }
}
