<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;

/** The catalogue starter follows the store root, respects Include in Menu and hides empty branches. */
class StarterCatalogue
{
    /**
     * @param CatalogueListInterface $catalogues
     */
    public function __construct(private readonly CatalogueListInterface $catalogues)
    {
    }

    /**
     * Read each store's current number of top-level catalogue tabs, and of those left out for having nothing to buy.
     *
     * @param list<int> $storeIds
     * @return list<array{id: int, count: int|null, leftOut: int|null}>
     */
    public function counts(array $storeIds): array
    {
        $counts = [];
        foreach ($storeIds as $storeId) {
            $counts[] = ['id' => $storeId] + $this->count($storeId);
        }

        return $counts;
    }

    /**
     * Return nulls when the catalogue cannot say which tabs are eligible.
     *
     * @param int $storeId
     * @return array{count: int|null, leftOut: int|null}
     */
    private function count(int $storeId): array
    {
        $count = $leftOut = 0;
        foreach ($this->catalogues->of($storeId)->getCategories() as $category) {
            if ($category->getLevel() !== 1) {
                continue;
            }
            if (!$category instanceof CatalogueCategoryEligibilityInterface) {
                return ['count' => null, 'leftOut' => null];
            }
            if (!$category->isIncluded() || !$category->isActive()) {
                continue;
            }
            if ($category->isTabEligible()) {
                ++$count;
                continue;
            }
            ++$leftOut;
        }

        return ['count' => $count, 'leftOut' => $leftOut];
    }
}
