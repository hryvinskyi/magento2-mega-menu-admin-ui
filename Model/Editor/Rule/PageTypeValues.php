<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\MegaMenuApi\Api\PageTypesInterface;

/**
 * The type of page a visit is to: one of the types the shop's modules list
 */
class PageTypeValues implements RuleValuesInterface
{
    /**
     * @param PageTypesInterface $pageTypes
     */
    public function __construct(private readonly PageTypesInterface $pageTypes)
    {
    }

    /**
     * @inheritDoc
     */
    public function describe(): array
    {
        $options = [];
        foreach ($this->pageTypes->all() as $code => $label) {
            $options[] = ['value' => (string)$code, 'label' => $label];
        }

        return ['valueType' => 'select', 'options' => $options];
    }
}
