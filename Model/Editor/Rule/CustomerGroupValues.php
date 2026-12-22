<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;

/**
 * The customer group a visit is of: one of the shop's groups, guests first
 *
 * @phpstan-import-type ValuesShape from RuleValuesInterface
 */
class CustomerGroupValues implements RuleValuesInterface
{
    /**
     * @param CustomerGroups $groups
     */
    public function __construct(private readonly CustomerGroups $groups)
    {
    }

    /**
     * @inheritDoc
     */
    public function describe(): array
    {
        return [
            'valueType' => 'select',
            'options' => array_map(
                static fn (array $group): array => ['value' => (string)$group['id'], 'label' => $group['code']],
                $this->groups->all()
            ),
        ];
    }
}
