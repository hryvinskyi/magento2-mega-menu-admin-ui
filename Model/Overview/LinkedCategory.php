<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;

/**
 * Why a store view does not show a category
 *
 * A category under one that is switched off is hidden with it, so it is the switch of the one above that counts.
 *
 * @phpstan-import-type TargetShape from LinkedTargetInterface
 */
class LinkedCategory implements LinkedTargetInterface
{
    /**
     * @param CatalogueListInterface $catalogues
     * @param StoreViewListInterface $storeViews
     */
    public function __construct(
        private readonly CatalogueListInterface $catalogues,
        private readonly StoreViewListInterface $storeViews
    ) {
    }

    /**
     * @inheritDoc
     */
    public function of(string $reference, int $storeId): array
    {
        $own = $this->categoriesOf($storeId);
        $category = $own[$reference] ?? null;
        if ($category === null) {
            return $this->outsideTheStoreView($reference);
        }
        $holder = $category;
        while ($holder !== null) {
            if (!$holder->isActive()) {
                return [
                    'state' => self::OFF, 'name' => $category->getName(), 'switched' => (string)$holder->getId(),
                ];
            }
            $holder = $own[$holder->getParentId()] ?? null;
        }

        return ['state' => self::ABSENT, 'name' => $category->getName(), 'switched' => $reference];
    }

    /**
     * Why a category that the store view's catalogue does not have is not shown there
     *
     * @param string $reference
     * @return TargetShape Absent when the catalogue of another store view has it, gone when none does
     */
    private function outsideTheStoreView(string $reference): array
    {
        foreach ($this->storeViews->all() as $storeView) {
            $category = $this->categoriesOf($storeView['id'])[$reference] ?? null;
            if ($category !== null) {
                return ['state' => self::ABSENT, 'name' => $category->getName(), 'switched' => $reference];
            }
        }

        return ['state' => self::GONE, 'name' => '', 'switched' => $reference];
    }

    /**
     * The categories a store view's catalogue has, switched on or off
     *
     * @param int $storeId
     * @return array<int, CatalogueCategoryInterface> Category id → the category
     */
    private function categoriesOf(int $storeId): array
    {
        $categories = [];
        foreach ($this->catalogues->of($storeId)->getCategories() as $category) {
            $categories[$category->getId()] = $category;
        }

        return $categories;
    }
}
