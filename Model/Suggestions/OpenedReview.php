<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;

/**
 * The menu and store view the Suggestions page opens on
 *
 * What the address names is opened. Where it names nothing, the page opens where an answer is awaited, in the order
 * the menus and their store views are listed.
 */
class OpenedReview
{
    /**
     * @param MenuRepositoryInterface $menus
     * @param SuggestionsInterface $suggestions
     * @param WaitingSuggestionsInterface $waiting
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly SuggestionsInterface $suggestions,
        private readonly WaitingSuggestionsInterface $waiting
    ) {
    }

    /**
     * Choose for what an address names
     *
     * A named menu is never replaced by another one. A named store view the menu is not shown in gives way to one it is
     * shown in.
     *
     * @param int|null $menu Null when the address names no menu
     * @param int|null $store Null when the address names no store view
     * @return array{menu:int|null,store:int|null} Null where there is nothing to open
     */
    public function of(?int $menu, ?int $store): array
    {
        $counts = $this->waiting->byStoreView();
        $chosen = $this->menu($menu, $counts);

        return [
            'menu' => $chosen,
            'store' => $chosen === null ? null : $this->store($chosen, $store, $counts[$chosen] ?? []),
        ];
    }

    /**
     * Count what waits where the page opens when the address names nothing
     *
     * @return int
     */
    public function waiting(): int
    {
        $counts = $this->waiting->byStoreView();
        $menu = $counts === [] ? null : $this->menu(null, $counts);
        $store = $menu === null ? null : $this->store($menu, null, $counts[$menu] ?? []);

        return $menu === null || $store === null ? 0 : $counts[$menu][$store] ?? 0;
    }

    /**
     * Choose a menu
     *
     * @param int|null $named
     * @param array<int,array<int,int>> $counts
     * @return int|null
     */
    private function menu(?int $named, array $counts): ?int
    {
        $ids = [];
        foreach ($this->menus->getList() as $menu) {
            $ids[] = $menu->getId();
        }
        if ($named !== null) {
            return in_array($named, $ids, true) ? $named : null;
        }

        return $this->awaited($ids, $counts) ?? $ids[0] ?? null;
    }

    /**
     * Choose a store view of a menu
     *
     * @param int $menu
     * @param int|null $named
     * @param array<int,int> $counts
     * @return int|null
     */
    private function store(int $menu, ?int $named, array $counts): ?int
    {
        $ids = $this->suggestions->storeIdsOf($menu);

        return $named !== null && in_array($named, $ids, true)
            ? $named
            : $this->awaited($ids, $counts) ?? $ids[0] ?? null;
    }

    /**
     * Get the first of the ids that has something waiting
     *
     * @param list<int> $ids
     * @param array<int,mixed> $counts
     * @return int|null
     */
    private function awaited(array $ids, array $counts): ?int
    {
        foreach ($ids as $id) {
            if (isset($counts[$id])) {
                return $id;
            }
        }

        return null;
    }
}
