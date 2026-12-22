<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Store\Model\ScopeInterface;

/**
 * Every store view a menu may serve, as the editor's placement, preview and titles need it: its name, the code of its
 * theme's family, the widths its theme gives that family's breakpoints, the menu other than this one that holds its
 * header, the day it is in its own time zone, the locale it speaks, whether it is the shop's default store view, and
 * its own code, which a title typed for it is kept under
 *
 * A store view whose theme belongs to no registered family has none (null) and no breakpoints: no storefront module
 * has told the engine about that theme. Its day is its own, because a store view's calendar is the one a rule about
 * the date is read in. A store view whose locale is not set has '' for it.
 *
 * @phpstan-type StoreShape array{
 *     id: int,
 *     name: string,
 *     family: string|null,
 *     breakpoints: list<array{name: string, width: int}>,
 *     heldBy: array{id: int, name: string}|null,
 *     today: string,
 *     locale: string,
 *     isDefault: bool,
 *     code: string
 * }
 */
class EditorStores
{
    private const DAY = 'Y-m-d';
    private const LOCALE = 'general/locale/code';

    /**
     * @param StoreViewListInterface $storeViews
     * @param ThemeFamiliesInterface $families
     * @param HeaderTakeover $headers
     * @param StoreClocksInterface $clocks
     * @param StoreViews $shopStoreViews
     * @param ScopeConfigInterface $config
     */
    public function __construct(
        private readonly StoreViewListInterface $storeViews,
        private readonly ThemeFamiliesInterface $families,
        private readonly HeaderTakeover $headers,
        private readonly StoreClocksInterface $clocks,
        private readonly StoreViews $shopStoreViews,
        private readonly ScopeConfigInterface $config
    ) {
    }

    /**
     * The store views the editor offers for this menu, in shop order, falling back to the default view.
     *
     * @param MenuInterface $menu
     * @return non-empty-list<int>
     */
    public function idsFor(MenuInterface $menu): array
    {
        $shop = array_column($this->storeViews->all(), 'id');
        $served = array_values(array_intersect($shop, $menu->getStoreIds()));

        return $served === [] ? [$this->shopStoreViews->defaultId()] : $served;
    }

    /**
     * Every store view, the admin's own left out, in the order the shop sorts them
     *
     * @param int $menuId The menu being edited, which holds no header it takes from itself
     * @return list<StoreShape>
     * @throws NoSuchEntityException When the menu that holds a header, or a store view, was removed while it was read
     */
    public function of(int $menuId): array
    {
        $stores = [];
        $defaultId = $this->shopStoreViews->defaultId();
        foreach ($this->storeViews->all() as $storeView) {
            $id = $storeView['id'];
            $family = $this->families->ofStore($id);
            $stores[] = [
                'id' => $id,
                'name' => $storeView['name'],
                'family' => $family?->getCode(),
                'breakpoints' => $this->breakpointsOf($family),
                'heldBy' => $this->headers->heldBy($id, $menuId),
                'today' => $this->clocks->forStore($id)->now()->format(self::DAY),
                'locale' => $this->localeOf($id),
                'isDefault' => $id === $defaultId,
                'code' => $this->shopStoreViews->codeOf($id),
            ];
        }

        return $stores;
    }

    /**
     * The breakpoints of a store view's theme, from the narrowest
     *
     * @param ThemeFamilyInterface|null $family The family of the theme; null when it belongs to none
     * @return list<array{name: string, width: int}>
     */
    private function breakpointsOf(?ThemeFamilyInterface $family): array
    {
        $breakpoints = [];
        foreach ($family?->getBreakpoints() ?? [] as $name => $width) {
            $breakpoints[] = ['name' => (string)$name, 'width' => $width];
        }

        return $breakpoints;
    }

    /**
     * The locale a store view speaks
     *
     * @param int $storeId
     * @return string '' when it is not set
     */
    private function localeOf(int $storeId): string
    {
        $locale = $this->config->getValue(self::LOCALE, ScopeInterface::SCOPE_STORE, $storeId);

        return is_string($locale) ? $locale : '';
    }
}
