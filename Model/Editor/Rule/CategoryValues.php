<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\UiFormElements\Api\CategoryTreeOptionsProviderInterface;

/**
 * The category whose page a visit is to: one of the shop's categories, each with its place in the tree
 */
class CategoryValues implements RuleValuesInterface
{
    /**
     * @param CategoryTreeOptionsProviderInterface $tree
     */
    public function __construct(private readonly CategoryTreeOptionsProviderInterface $tree)
    {
    }

    /**
     * @inheritDoc
     */
    public function describe(): array
    {
        return ['valueType' => 'select', 'options' => $this->tree->getOptions()];
    }
}
