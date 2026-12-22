<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Magento\Framework\Exception\LocalizedException;

/**
 * The values a fact of a display rule is compared with, as the expression builder offers them
 *
 * One is kept for each fact whose values the shop knows, by the fact's code; a fact with none is compared with text
 * the admin types. A module that adds a fact adds its values the same way.
 *
 * @phpstan-type OptionShape array{value: string, label: string, level?: int, parent?: string}
 * @phpstan-type ValuesShape array{valueType: string, options: list<OptionShape>, scalarType?: string}
 */
interface RuleValuesInterface
{
    /**
     * How the builder edits a value of the fact: as a choice among options, or as a value of a scalar type
     *
     * @return ValuesShape
     * @throws LocalizedException When the shop's values cannot be read
     */
    public function describe(): array;
}
