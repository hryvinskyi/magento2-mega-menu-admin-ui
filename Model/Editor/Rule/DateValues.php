<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

/**
 * The day of a visit: a day of the calendar, which the builder edits as a date
 */
class DateValues implements RuleValuesInterface
{
    /**
     * @inheritDoc
     */
    public function describe(): array
    {
        return ['valueType' => 'scalar', 'options' => [], 'scalarType' => 'date'];
    }
}
