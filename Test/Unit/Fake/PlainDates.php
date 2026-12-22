<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;

/**
 * Dates that read as the pattern they are written in: "day|2026-11-27 00:00:00", so a test sees which instant was
 * worded and how
 */
class PlainDates extends AdminDates
{
    public function __construct()
    {
    }

    /**
     * @param string $instant
     * @return string
     */
    public function date(string $instant): string
    {
        return 'date|' . $instant;
    }

    /**
     * @param string $instant
     * @return string
     */
    public function day(string $instant): string
    {
        return 'day|' . $instant;
    }

    /**
     * @param string $instant
     * @return string
     */
    public function time(string $instant): string
    {
        return 'time|' . $instant;
    }
}
