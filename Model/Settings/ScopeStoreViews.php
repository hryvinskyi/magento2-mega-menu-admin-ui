<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Magento\Store\Model\StoreManagerInterface;

/**
 * The store views a scope of the settings page speaks for, with their names: every store view at the default scope,
 * the store views of the website at a website's scope, the one store view at a store view's scope
 */
class ScopeStoreViews
{
    /**
     * @param StoreViews $storeViews
     * @param StoreManagerInterface $storeManager
     */
    public function __construct(
        private readonly StoreViews $storeViews,
        private readonly StoreManagerInterface $storeManager
    ) {
    }

    /**
     * Get the store views of a scope, in the order the shop sorts them
     *
     * @param int|null $websiteId
     * @param int|null $storeId
     * @return array<int, string> Store view id → its name
     */
    public function of(?int $websiteId, ?int $storeId): array
    {
        $names = [];
        foreach ($this->storeViews->all() as $id => $storeView) {
            if ($this->belongs($id, $websiteId, $storeId)) {
                $names[$id] = $storeView['name'];
            }
        }

        return $names;
    }

    /**
     * Whether a store view is one the scope speaks for
     *
     * @param int $id
     * @param int|null $websiteId
     * @param int|null $storeId
     * @return bool
     */
    private function belongs(int $id, ?int $websiteId, ?int $storeId): bool
    {
        if ($storeId !== null) {
            return $id === $storeId;
        }
        if ($websiteId !== null) {
            return (int) $this->storeManager->getStore($id)->getWebsiteId() === $websiteId;
        }

        return true;
    }
}
