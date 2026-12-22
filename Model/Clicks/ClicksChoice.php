<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;

/**
 * The menu and the store views an address of the page chooses
 *
 * The shop's default store view comes first: where store views differ, as in the names of the links, the first one
 * that has an answer gives it.
 *
 * @phpstan-type ChoiceShape array{
 *     menu: MenuInterface|null,
 *     menus: list<array{id: int, name: string}>,
 *     stores: list<int>
 * }
 */
class ClicksChoice
{
    /**
     * @param StoreViews $views
     * @param MenuRepositoryInterface $menus
     * @param HeaderPlacementInterface $headers
     */
    public function __construct(
        private readonly StoreViews $views,
        private readonly MenuRepositoryInterface $menus,
        private readonly HeaderPlacementInterface $headers
    ) {
    }

    /**
     * Read a choice
     *
     * @param int|null $menu Null for the menu of the header
     * @param int|null $store Null for every store view
     * @return ChoiceShape|null `menu` is null in a shop without menus; null when the shop does not have what was
     *     asked for
     */
    public function of(?int $menu, ?int $store): ?array
    {
        $stores = array_keys($this->views->all());
        $default = $this->views->defaultId();
        $menus = $choices = [];
        foreach ($this->menus->getList() as $item) {
            $menus[$item->getId()] = $item;
            $choices[] = ['id' => $item->getId(), 'name' => $item->getName()];
        }
        if (($menu !== null && !isset($menus[$menu])) || ($store !== null && !in_array($store, $stores, true))) {
            return null;
        }
        $chosen = $store !== null
            ? [$store]
            : [...array_intersect($stores, [$default]), ...array_diff($stores, [$default])];

        return [
            'menu' => $menu === null ? $this->menuOfTheHeader($chosen, $menus) : $menus[$menu],
            'menus' => $choices,
            'stores' => $chosen,
        ];
    }

    /**
     * Find the menu in the header of the first store view that has one, else the first menu
     *
     * @param list<int> $stores
     * @param array<int,MenuInterface> $menus
     * @return MenuInterface|null Null in a shop without menus
     */
    private function menuOfTheHeader(array $stores, array $menus): ?MenuInterface
    {
        foreach ($stores as $store) {
            $shown = $menus[$this->headers->menuIdOf($store) ?? 0] ?? null;
            if ($shown !== null) {
                return $shown;
            }
        }

        return $menus[array_key_first($menus) ?? 0] ?? null;
    }
}
