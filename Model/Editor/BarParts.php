<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VariantInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * Who is in the bar of a store view today, for each customer group, as the storefront itself answers it
 *
 * Each group's visit of today, on no particular page, is given the variant the storefront would give it, and the bar
 * is what the storefront prepares of the written draft for that variant. A top of the draft that bar does not hold is
 * left out: because of its own display rule when the variant hides the top itself, and otherwise because the
 * storefront has nothing to show for it — the writer leaves out a top whose category has nothing to buy, and a top
 * whose parts the variant all hides is left out with them. Display rules alone would miss both.
 *
 * @phpstan-type LeftOutShape array{part: string, reason: string}
 * @phpstan-type GroupBarShape array{group: int, leftOut: list<LeftOutShape>}
 */
class BarParts
{
    /**
     * @param CustomerGroups $groups
     * @param VisitFactoryInterface $visits
     * @param MenuForVisitInterface $storefront
     */
    public function __construct(
        private readonly CustomerGroups $groups,
        private readonly VisitFactoryInterface $visits,
        private readonly MenuForVisitInterface $storefront
    ) {
    }

    /**
     * The tops of a draft each customer group's bar leaves out today, in the order of the draft's bar
     *
     * @param TreeInterface $tree The draft's tree
     * @param WrittenMenuInterface $menu The same draft written for the store view
     * @return list<GroupBarShape> One for each customer group, guests first
     * @throws LocalizedException When the customer groups cannot be read
     */
    public function of(TreeInterface $tree, WrittenMenuInterface $menu): array
    {
        $head = $menu->getHead();
        $bars = [];
        foreach ($this->groups->all() as $group) {
            $variant = $this->storefront->variantOf(
                $head,
                $this->visits->forNoPage($head->getStoreId(), $group['id'])
            );
            $bars[] = ['group' => $group['id'], 'leftOut' => $this->leftOut($tree, $menu, $variant)];
        }

        return $bars;
    }

    /**
     * The tops of the draft the bar of one variant does not hold, each with why
     *
     * @param TreeInterface $tree
     * @param WrittenMenuInterface $menu
     * @param VariantInterface $variant
     * @return list<LeftOutShape>
     */
    private function leftOut(TreeInterface $tree, WrittenMenuInterface $menu, VariantInterface $variant): array
    {
        $shown = array_map(
            static fn (WrittenEntryInterface $entry): string => $entry->getPartId(),
            $this->storefront->prepare($menu, $variant)->getEntries()
        );
        $leftOut = [];
        foreach ($tree->getParts() as $top) {
            $id = $top->getId();
            if (in_array($id, $shown, true)) {
                continue;
            }
            $reason = $variant->hides($id) ? LeftOutReason::Rule : LeftOutReason::NothingToShow;
            $leftOut[] = ['part' => $id, 'reason' => $reason->value];
        }

        return $leftOut;
    }
}
