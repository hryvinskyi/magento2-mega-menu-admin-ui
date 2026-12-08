<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Reference\ReferenceMatchInterface;
use Hryvinskyi\MegaMenuApi\Api\LinkSearchInterface;

/**
 * The things of the shop a person may add to a menu, as the editor's drawer reads them
 *
 * How many a page holds is decided here and not by the request: a screen says which page it wants, and the whole
 * catalogue is never an answer, whatever a request asks for. Each match travels as what it is, the reference that
 * would link to it, its name in the store view and what tells it from another of the same name — so the drawer
 * writes the reference into the tree without knowing what a reference of that kind holds.
 *
 * @phpstan-type MatchShape array{kind: string, label: string, reference: array<string, string|int>, name: string,
 *     path: string}
 * @phpstan-type FoundShape array{matches: list<MatchShape>, more: bool}
 */
class AddableThings
{
    /**
     * The greatest number of matches one page of the drawer holds
     */
    public const PER_PAGE = 20;

    /**
     * @param LinkSearchInterface $links
     */
    public function __construct(private readonly LinkSearchInterface $links)
    {
    }

    /**
     * One page of what the shop has whose name holds the words
     *
     * @param string $words
     * @param int $storeId
     * @param int $page From the first page the search counts
     * @return FoundShape
     */
    public function found(string $words, int $storeId, int $page): array
    {
        $found = $this->links->find($words, $storeId, $page, self::PER_PAGE);

        return [
            'matches' => array_map(
                static fn (ReferenceMatchInterface $match): array => [
                    'kind' => $match->getKind(),
                    'label' => $match->getLabel(),
                    'reference' => $match->getReference(),
                    'name' => $match->getName(),
                    'path' => $match->getPath(),
                ],
                $found->getMatches()
            ),
            'more' => $found->hasMore(),
        ];
    }
}
