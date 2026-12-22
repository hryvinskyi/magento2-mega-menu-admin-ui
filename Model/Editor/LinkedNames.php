<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;

/**
 * What the trees of a screen link to, as the store views it names them for call each thing
 *
 * A part whose title is left empty shows the name of what it leads to, which differs between store views; the screen
 * calls the part by the name the store view it looks at gives, so every store view's name is carried.
 *
 * @phpstan-type LinkedShape array{
 *     storeId: int,
 *     reference: array<string, string|int>,
 *     name: string,
 *     address: string|null,
 *     products: int|null
 * }
 */
class LinkedNames
{
    /**
     * @param TreeLinksInterface $things
     */
    public function __construct(private readonly TreeLinksInterface $things)
    {
    }

    /**
     * Every thing the tree links to, once for each store view that names it, the store views in the order given
     *
     * @param TreeInterface $tree
     * @param list<int> $storeIds
     * @return list<LinkedShape>
     */
    public function of(TreeInterface $tree, array $storeIds): array
    {
        $linked = [];
        foreach ($storeIds as $storeId) {
            array_push($linked, ...$this->named($this->things->inTree($tree, $storeId), $storeId));
        }

        return $linked;
    }

    /**
     * Every thing any of the trees links to, each once, as one store view names it
     *
     * @param list<TreeInterface> $trees
     * @param int $storeId
     * @return list<LinkedShape>
     */
    public function ofAll(array $trees, int $storeId): array
    {
        return $this->named($this->things->inTrees($trees, $storeId), $storeId);
    }

    /**
     * @param list<LinkedThingInterface> $things
     * @param int $storeId The store view they are named in
     * @return list<LinkedShape>
     */
    private function named(array $things, int $storeId): array
    {
        return array_map(static fn (LinkedThingInterface $thing): array => [
            'storeId' => $storeId,
            'reference' => $thing->getReference(),
            'name' => $thing->getName(),
            'address' => $thing->getAddress(),
            'products' => $thing->getProductCount(),
        ], $things);
    }
}
