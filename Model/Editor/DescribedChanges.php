<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Tree\FieldChangeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeChangeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\DesignChangeListInterface;
use Hryvinskyi\MegaMenuApi\Api\Tree\TreeChangeListInterface;

/**
 * What a version changes against the one it is measured from, as data the editor counts and lists: each part added,
 * removed, moved or changed in the tree, with the fields that changed, and each field of the Design that changed
 *
 * The engine decides what counts as a change; this only carries its answer. With nothing to measure against — a
 * menu never published — there are no changes, as nothing is live for the version to differ from. A value before and
 * after travels as the JSON text of its stored form, whatever its shape, and as null where the field was absent.
 *
 * @phpstan-import-type DesignShape from DesignAndPlacement
 * @phpstan-type FieldChangeShape array{field: string, before: string|null, after: string|null}
 * @phpstan-type TreeChangeShape array{
 *     kind: string,
 *     partId: string,
 *     holderId: string,
 *     position: int,
 *     fields: list<FieldChangeShape>
 * }
 * @phpstan-type ChangesShape array{tree: list<TreeChangeShape>, design: list<FieldChangeShape>}
 */
class DescribedChanges
{
    /**
     * @param TreeChangeListInterface $trees
     * @param DesignChangeListInterface $designs
     */
    public function __construct(
        private readonly TreeChangeListInterface $trees,
        private readonly DesignChangeListInterface $designs
    ) {
    }

    /**
     * Describe what a tree and a Design change against the ones they are measured from
     *
     * @param TreeInterface|null $fromTree Null when there is no tree to measure against
     * @param TreeInterface $tree
     * @param DesignShape|null $fromDesign Null when there is no Design to measure against
     * @param DesignShape $design
     * @return ChangesShape
     */
    public function of(?TreeInterface $fromTree, TreeInterface $tree, ?array $fromDesign, array $design): array
    {
        return [
            'tree' => $fromTree === null ? [] : array_map(
                fn (TreeChangeInterface $change): array => [
                    'kind' => $change->getKind()->value,
                    'partId' => $change->getPartId(),
                    'holderId' => $change->getHolderId(),
                    'position' => $change->getPosition(),
                    'fields' => $this->fields($change->getFieldChanges()),
                ],
                $this->trees->between($fromTree, $tree)
            ),
            'design' => $fromDesign === null ? [] : $this->fields($this->designs->between($fromDesign, $design)),
        ];
    }

    /**
     * @param list<FieldChangeInterface> $changes
     * @return list<FieldChangeShape>
     */
    private function fields(array $changes): array
    {
        return array_map(
            fn (FieldChangeInterface $change): array => [
                'field' => $change->getField(),
                'before' => $this->printed($change->getBefore()),
                'after' => $this->printed($change->getAfter()),
            ],
            $changes
        );
    }

    /**
     * The JSON text of a stored value
     *
     * @param mixed $value Decoded JSON; null for a field that is absent
     * @return string|null
     * @throws \JsonException When the value is not one JSON can hold, which nothing the engine stores is
     */
    private function printed(mixed $value): ?string
    {
        return $value === null
            ? null
            : json_encode($value, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
