<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FilterValueInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\FilterValuesInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The labels and product counts shown beside a draft's filter selection.
 */
class EditorFilterValues
{
    /**
     * @param MenuVersionsInterface $versions
     * @param FilterValuesInterface $filters
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly FilterValuesInterface $filters
    ) {
    }

    /**
     * Read values for the selection on screen, which may differ from the saved draft.
     *
     * @param int $menuId
     * @param int $storeId
     * @param int $categoryId
     * @param string $attribute
     * @return array{values: list<array{label: string, count: int}>}
     * @throws NoSuchEntityException When no menu has the id
     */
    public function of(int $menuId, int $storeId, int $categoryId, string $attribute): array
    {
        $this->versions->draftOf($menuId);

        return [
            'values' => array_map(
                static fn (FilterValueInterface $value): array => [
                    'label' => $value->getLabel(),
                    'count' => $value->getCount(),
                ],
                $this->filters->of($storeId, $categoryId, $attribute)
            ),
        ];
    }
}
