<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftBarInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;

/**
 * The bar of a menu as visitors read it, for its row on the Menus page: the title of each item, in their order
 *
 * A live menu shows what visitors are given: its written menu for the first store view it serves. Anything else
 * shows its draft as it would be written there: a menu never published, a live menu whose written menu is missing,
 * and a menu that serves no store view, which is shown for the default store view.
 *
 * Reading the list changes nothing: both the written menu and the draft's bar are read without writing anything for
 * the storefront and without throwing any cached page away. The draft's bar is written without the panels under it,
 * which a row does not show.
 *
 * @phpstan-type BarShape list<array{title: string}>
 */
class MenuBar
{
    /**
     * @param WrittenMenuLookupInterface $written
     * @param DraftBarInterface $drafts
     */
    public function __construct(
        private readonly WrittenMenuLookupInterface $written,
        private readonly DraftBarInterface $drafts
    ) {
    }

    /**
     * Get the bar of a menu
     *
     * @param MenuInterface $menu
     * @param bool $live Whether a regular version of the menu is in effect
     * @param int $defaultStoreId The store view a menu that serves none is shown for
     * @return BarShape
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu was removed while it was read
     */
    public function of(MenuInterface $menu, bool $live, int $defaultStoreId): array
    {
        $storeId = $menu->getStoreIds()[0] ?? null;
        $entries = ($live && $storeId !== null ? $this->writtenEntries($menu->getId(), $storeId) : null)
            ?? $this->drafts->barOf($menu->getId(), $storeId ?? $defaultStoreId);

        return array_map(
            static fn (WrittenEntryInterface $entry): array => ['title' => $entry->getTitle()],
            $entries
        );
    }

    /**
     * The entries of the bar of the written menu of a menu and a store view, or null when none is written there
     *
     * @param int $menuId
     * @param int $storeId
     * @return list<WrittenEntryInterface>|null
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the written menu was removed while it was read
     */
    private function writtenEntries(int $menuId, int $storeId): ?array
    {
        return $this->written->writtenMenuOf($menuId, $storeId)?->getEntries();
    }
}
