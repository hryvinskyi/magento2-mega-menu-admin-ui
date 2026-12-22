<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

/**
 * Counts the days between two calendar days
 */
class CalendarDays
{
    private const SECONDS_IN_A_DAY = 86400;

    /**
     * Count how many days one day is after another
     *
     * @param string $from `Y-m-d`
     * @param string $to `Y-m-d`
     * @return int Below zero when the second day comes first
     */
    public function between(string $from, string $to): int
    {
        return $this->numberOf($to) - $this->numberOf($from);
    }

    /**
     * Get the day that is a number of days before another
     *
     * @param string $day `Y-m-d`
     * @param int $days
     * @return string `Y-m-d`
     */
    public function before(string $day, int $days): string
    {
        return gmdate('Y-m-d', ($this->numberOf($day) - $days) * self::SECONDS_IN_A_DAY);
    }

    /**
     * The number of a calendar day, one more for each day after it
     *
     * @param string $day `Y-m-d`
     * @return int
     */
    private function numberOf(string $day): int
    {
        $midnight = strtotime($day . ' 00:00:00 UTC');
        if ($midnight === false) {
            throw new \LogicException('Not a calendar day: ' . $day);
        }

        return intdiv($midnight, self::SECONDS_IN_A_DAY);
    }
}
