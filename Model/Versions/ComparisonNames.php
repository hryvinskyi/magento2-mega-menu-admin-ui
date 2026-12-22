<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\LinkedNames;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;

/**
 * The trees the Versions page words its changes from, and the names of what they link to
 *
 * A part may be missing or lead somewhere else in another version, even with the same id, so each version's tree is
 * carried. What a reference is called does not depend on the version that holds it, so the names are read once for
 * all of them.
 *
 * @phpstan-import-type LinkedShape from LinkedNames
 * @phpstan-type NamesShape array{trees: list<array{version: int, tree: string}>, linked: list<LinkedShape>}
 */
class ComparisonNames
{
    /**
     * @param TreeParserInterface $parser
     * @param LinkedNames $links
     */
    public function __construct(
        private readonly TreeParserInterface $parser,
        private readonly LinkedNames $links
    ) {
    }

    /**
     * Print the trees and name what they link to
     *
     * @param array<int,TreeInterface> $trees Keyed by version id
     * @param int $storeId
     * @return NamesShape
     */
    public function of(array $trees, int $storeId): array
    {
        $printed = [];
        foreach ($trees as $version => $tree) {
            $printed[] = ['version' => $version, 'tree' => $this->parser->print($tree)];
        }

        return ['trees' => $printed, 'linked' => $this->links->ofAll(array_values($trees), $storeId)];
    }
}
