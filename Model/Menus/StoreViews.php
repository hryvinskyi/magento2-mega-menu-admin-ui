<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Magento\Store\Model\StoreManagerInterface;

/**
 * The shop's store views as the Menus page names them: each with its name and the label of its theme's family
 *
 * A store view whose theme belongs to no registered family has no label (null): no storefront module has told the
 * engine about that theme, and the page says nothing about it rather than guessing.
 *
 * @phpstan-type StoreViewShape array{id: int, name: string, theme: string|null}
 */
class StoreViews
{
    /**
     * @param StoreViewListInterface $storeViews
     * @param ThemeFamiliesInterface $families
     * @param StoreManagerInterface $storeManager
     */
    public function __construct(
        private readonly StoreViewListInterface $storeViews,
        private readonly ThemeFamiliesInterface $families,
        private readonly StoreManagerInterface $storeManager
    ) {
    }

    /**
     * Get every store view of the shop, the admin's own left out, in the order the shop sorts them
     *
     * @return array<int, StoreViewShape> Keyed by store view id
     */
    public function all(): array
    {
        $all = [];
        foreach ($this->storeViews->all() as $storeView) {
            $all[$storeView['id']] = [
                'id' => $storeView['id'],
                'name' => $storeView['name'],
                'theme' => $this->families->ofStore($storeView['id'])?->getLabel(),
            ];
        }

        return $all;
    }

    /**
     * Get the id of the shop's default store view
     *
     * @return int
     */
    public function defaultId(): int
    {
        return (int) $this->storeManager->getDefaultStoreView()?->getId();
    }
}
