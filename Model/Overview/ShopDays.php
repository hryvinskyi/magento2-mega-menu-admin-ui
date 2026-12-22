<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;

/**
 * How many days away a moment is, as the shop's calendar counts them
 *
 * Midnight makes the difference, not the hours: a switch two hours from now is a day away when the date changes in
 * between, and a day the clocks change in is one day like any other.
 */
class ShopDays
{
    private const SECONDS_IN_A_DAY = 86400;

    /**
     * @param ShopTime $time
     */
    public function __construct(private readonly ShopTime $time)
    {
    }

    /**
     * Count the days from today to the day of an instant
     *
     * @param string $instant UTC, `Y-m-d H:i:s`
     * @return int Below zero for a day gone by
     */
    public function until(string $instant): int
    {
        return $this->numberOf($this->time->dayOf($instant)) - $this->numberOf($this->time->dayOf(null));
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
