<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * The bars a store view's visitors are given of one menu, described for a browser to measure
 *
 * Display rules give one customer group more items than another, so a bar can fit for guests and wrap for a group
 * that signs in. Groups that are given the same bar share one description.
 *
 * @phpstan-import-type BarShape from BarMeasures
 */
class GroupBars
{
    /**
     * @param CustomerGroups $groups
     * @param VisitFactoryInterface $visits
     * @param MenuForVisitInterface $storefront
     * @param BarMeasures $measures
     */
    public function __construct(
        private readonly CustomerGroups $groups,
        private readonly VisitFactoryInterface $visits,
        private readonly MenuForVisitInterface $storefront,
        private readonly BarMeasures $measures
    ) {
    }

    /**
     * Describe each different bar the customer groups are given today
     *
     * @param WrittenMenuInterface $menu The menu written for the store view
     * @param int $storeId
     * @return list<BarShape> None for a store view whose theme has no known bar
     * @throws LocalizedException When the customer groups cannot be read
     */
    public function of(WrittenMenuInterface $menu, int $storeId): array
    {
        $bars = [];
        foreach ($this->groups->all() as $group) {
            $variant = $this->storefront->variantOf(
                $menu->getHead(),
                $this->visits->forNoPage($storeId, $group['id'])
            );
            $bar = $this->measures->of($this->storefront->prepare($menu, $variant), $storeId);
            if ($bar !== null && !in_array($bar, $bars, true)) {
                $bars[] = $bar;
            }
        }

        return $bars;
    }
}
