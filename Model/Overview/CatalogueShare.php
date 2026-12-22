<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenSubmenuInterface;

/**
 * What of a menu follows the catalogue by itself: items of the bar, names of categories, lists of subcategories and
 * products
 *
 * Only what a visitor is shown counts, so an item left out of the bar and a submenu with nothing in it say nothing.
 *
 * @phpstan-type FollowShape array{bar: int, names: bool, under: list<string>, products: bool}
 */
class CatalogueShare
{
    private const CATEGORY_GROUP = 'cats';
    private const PRODUCTS = 'products';
    private const CATEGORY_LINK = 'cat';

    /**
     * Tell what follows the catalogue
     *
     * @param TreeInterface $tree The menu as it is set up
     * @param WrittenMenuInterface $guest The menu as the visitor is given it
     * @return FollowShape `bar`: how many items of the bar are categories of a group; `names`: whether a category
     *     is shown under its own name; `under`: the items whose submenu lists categories, by title
     */
    public function of(TreeInterface $tree, WrittenMenuInterface $guest): array
    {
        $follow = ['bar' => 0, 'names' => false, 'under' => [], 'products' => false];
        foreach ($guest->getEntries() as $entry) {
            $part = $tree->find($entry->getPartId());
            if ($part === null) {
                continue;
            }
            if ($part->getKind() === self::CATEGORY_GROUP) {
                ++$follow['bar'];
                continue;
            }
            $opens = $entry->getSubmenu() !== null;
            $shown = [$part, ...($opens ? $this->below($part) : [])];
            $kinds = array_map(static fn (PartInterface $one): string => $one->getKind(), $shown);
            $follow['names'] = $follow['names'] || array_filter($shown, $this->isNamedByCategory(...)) !== [];
            $follow['products'] = $follow['products'] || in_array(self::PRODUCTS, $kinds, true);
            if ($opens && (in_array(self::CATEGORY_GROUP, $kinds, true)
                || $part->getValues()->text('sub') === WrittenSubmenuInterface::TABS)
            ) {
                $follow['under'][] = $entry->getTitle();
            }
        }

        return $follow;
    }

    /**
     * Whether a part shows the name of the category it links to, as nobody typed a title for it
     *
     * @param PartInterface $part
     * @return bool
     */
    private function isNamedByCategory(PartInterface $part): bool
    {
        $values = $part->getValues();

        return $values->child('link')->text('k') === self::CATEGORY_LINK
            && trim(implode('', $values->texts('t'))) === '';
    }

    /**
     * Every part under a part, however deep
     *
     * @param PartInterface $part
     * @return list<PartInterface>
     */
    private function below(PartInterface $part): array
    {
        $below = [];
        foreach ($part->getChildren() as $child) {
            array_push($below, $child, ...$this->below($child));
        }

        return $below;
    }
}
