<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;

/**
 * What a part of a menu is called in a store view: its own title there, its title for every store view, or the name
 * of what it leads to
 */
class PartNames
{
    private const EVERY_STORE_VIEW = '*';

    /** @var array<int, array<int, array{tree: TreeInterface, things: list<LinkedThingInterface>}>> */
    private array $linked = [];

    /**
     * @param StoreViews $stores
     * @param TreeLinksInterface $links
     */
    public function __construct(private readonly StoreViews $stores, private readonly TreeLinksInterface $links)
    {
    }

    /**
     * Get the name of a part
     *
     * @param TreeInterface $tree The menu the part belongs to
     * @param PartInterface $part
     * @param int $storeId
     * @return string Empty for a part that has no title and leads to nothing with a name
     */
    public function of(TreeInterface $tree, PartInterface $part, int $storeId): string
    {
        $titles = $part->getValues()->texts('t');
        foreach ([$this->stores->codeOf($storeId), self::EVERY_STORE_VIEW] as $code) {
            $title = trim($titles[$code] ?? '');
            if ($title !== '') {
                return $title;
            }
        }
        $link = $part->getValues()->child('link')->toArray();
        foreach ($link === [] ? [] : $this->thingsIn($tree, $storeId) as $thing) {
            $reference = $thing->getReference();
            if (array_intersect_key($link, $reference) == $reference) {
                return $thing->getName();
            }
        }

        return '';
    }

    /**
     * Get the name of the item of the bar a part belongs to
     *
     * @param TreeInterface $tree
     * @param PartInterface $part
     * @param int $storeId
     * @return string Empty for a part that stands in the bar itself
     */
    public function ofItemAbove(TreeInterface $tree, PartInterface $part, int $storeId): string
    {
        $above = $this->above($tree, $part);
        $item = end($above);

        return $item === false ? '' : $this->of($tree, $item, $storeId);
    }

    /**
     * Get the title of the nearest part between a part and its item of the bar that has one, such as a column's
     *
     * @param TreeInterface $tree
     * @param PartInterface $part
     * @param int $storeId
     * @return string|null
     */
    public function ofHeadingAbove(TreeInterface $tree, PartInterface $part, int $storeId): ?string
    {
        foreach (array_slice($this->above($tree, $part), 0, -1) as $holder) {
            $name = $this->of($tree, $holder, $storeId);
            if ($name !== '') {
                return $name;
            }
        }

        return null;
    }

    /**
     * The parts a part stands in, the nearest first and the item of the bar last
     *
     * @param TreeInterface $tree
     * @param PartInterface $part
     * @return list<PartInterface>
     */
    private function above(TreeInterface $tree, PartInterface $part): array
    {
        $above = [];
        for ($holder = $tree->parentOf($part->getId()); $holder !== null; $holder = $tree->parentOf($holder->getId())) {
            $above[] = $holder;
        }

        return $above;
    }

    /**
     * Everything a tree links to, as a store view names it
     *
     * The tree is kept beside its things, so its identity is not given to another one while they are.
     *
     * @param TreeInterface $tree
     * @param int $storeId
     * @return list<LinkedThingInterface>
     */
    private function thingsIn(TreeInterface $tree, int $storeId): array
    {
        $id = spl_object_id($tree);
        $this->linked[$id][$storeId] ??= ['tree' => $tree, 'things' => $this->links->inTree($tree, $storeId)];

        return $this->linked[$id][$storeId]['things'];
    }
}
