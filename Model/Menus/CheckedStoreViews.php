<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Magento\Store\Model\StoreManagerInterface;

/**
 * The store views a draft is checked for: those it is placed in, or the default one while it is placed in none
 *
 * A draft that waits for a place still has links that lead nowhere and colours that cannot be read, so it is checked
 * as the shop's default store view would show it. A store view the shop no longer has is left out.
 */
class CheckedStoreViews
{
    /**
     * @param StoreManagerInterface $stores
     */
    public function __construct(private readonly StoreManagerInterface $stores)
    {
    }

    /**
     * Get the store views to check a draft for
     *
     * @param list<int> $named The store views the draft is placed in
     * @return list<int> In the order they are named; empty only in a shop with no default store view
     */
    public function among(array $named): array
    {
        $shop = $this->stores->getStores();
        $placed = array_values(array_filter($named, static fn (int $storeId): bool => isset($shop[$storeId])));
        $default = $this->stores->getDefaultStoreView();

        return $placed === [] && $default !== null ? [(int)$default->getId()] : $placed;
    }
}
