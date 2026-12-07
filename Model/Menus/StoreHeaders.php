<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\HeaderPlacementInterface;

/**
 * Which menu the header of each store view shows, for the side column of the Menus page and the "New menu" form
 *
 * A store view whose header shows no menu of this module shows the theme's own menu (`menu` null).
 *
 * @phpstan-import-type StoreViewShape from StoreViews
 * @phpstan-type HeaderShape array{id: int, name: string, theme: string|null, menu: array{id: int, name: string}|null}
 */
class StoreHeaders
{
    /**
     * @param HeaderPlacementInterface $headers
     */
    public function __construct(private readonly HeaderPlacementInterface $headers)
    {
    }

    /**
     * Get each store view with the menu its header shows
     *
     * @param array<int,StoreViewShape> $stores The shop's store views, keyed by id
     * @param array<int,string> $menuNames The names of the shop's menus, keyed by id
     * @return list<HeaderShape>
     */
    public function of(array $stores, array $menuNames): array
    {
        $headers = [];
        foreach ($stores as $store) {
            $menuId = $this->headers->menuIdOf($store['id']);
            $headers[] = $store + [
                'menu' => $menuId !== null && isset($menuNames[$menuId])
                    ? ['id' => $menuId, 'name' => $menuNames[$menuId]]
                    : null,
            ];
        }

        return $headers;
    }
}
