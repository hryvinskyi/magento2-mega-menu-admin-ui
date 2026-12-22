<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StoreSelection;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;

/**
 * The view used for the timeline, the day panel and both sides of a comparison
 */
class VersionStoreView
{
    /**
     * @param StoreViews $stores
     * @param StoreSelection $selection
     */
    public function __construct(
        private readonly StoreViews $stores,
        private readonly StoreSelection $selection
    ) {
    }

    /**
     * Only an explicit choice follows the admin to another page.
     *
     * @param MenuInterface $menu
     * @return array{storeId: int, selectedStore: int|null}
     */
    public function of(MenuInterface $menu): array
    {
        $ids = $menu->getStoreIds();
        $selected = $this->selection->among($ids);

        return ['storeId' => $selected ?? $ids[0] ?? $this->stores->defaultId(), 'selectedStore' => $selected];
    }

    /**
     * Resolve the code used to read a store-specific title.
     *
     * @param int $storeId
     * @return string
     */
    public function codeOf(int $storeId): string
    {
        return $this->stores->codeOf($storeId);
    }
}
