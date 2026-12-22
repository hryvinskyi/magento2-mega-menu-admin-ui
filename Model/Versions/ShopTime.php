<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;

/**
 * A time an admin picks for a version, read as the shop's own: a day and a time of day on a half hour
 * (`2026-11-27T09:30`), in the time zone of the shop's default scope, which is the zone every store view's clock
 * falls back to
 *
 * The time is the instant the shop's clocks first show it. When the clocks go back an hour is shown twice, and the
 * first showing is the one meant, the moment the clocks reach that time. When they go forward an hour is never shown,
 * and a time inside it is no time at all: it is refused rather than moved, so nothing goes live at an hour the admin
 * did not pick.
 */
class ShopTime
{
    private const DEFAULT_SCOPE = 0;
    private const SHAPE = '/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/D';
    private const WALL = 'Y-m-d\TH:i';
    private const CALENDAR_DAY = 'Y-m-d';
    private const HALF_HOUR = 30;
    private const HOURS = 24;

    /**
     * The times a day may start at, the clocks skipping an hour at most
     */
    private const FIRST_TIMES = ['00:00', '00:30', '01:00'];

    /**
     * Seconds either side of a time within which the clocks change at most once
     */
    private const AROUND = 86400;

    /**
     * @param StoreClocksInterface $clocks
     * @param UtcClockInterface $utc
     */
    public function __construct(
        private readonly StoreClocksInterface $clocks,
        private readonly UtcClockInterface $utc
    ) {
    }

    /**
     * Read a time of the shop as the instant its clocks first show it
     *
     * @param string $time `Y-m-d\TH:i`, the minutes 00 or 30
     * @return \DateTimeImmutable|null The instant, in UTC; null when the text is no day the calendar has at a half
     *     hour a clock reaches, or a time the shop's clocks skip
     */
    public function instantOf(string $time): ?\DateTimeImmutable
    {
        if (preg_match(self::SHAPE, $time, $part) !== 1
            || !checkdate((int)$part[2], (int)$part[3], (int)$part[1])
            || (int)$part[4] >= self::HOURS
            || (int)$part[5] % self::HALF_HOUR !== 0
        ) {
            return null;
        }
        $wall = $this->utc->now()
            ->setDate((int)$part[1], (int)$part[2], (int)$part[3])
            ->setTime((int)$part[4], (int)$part[5])
            ->getTimestamp();
        $zone = $this->zoneOfShop();
        $showings = [];
        foreach ([$wall - self::AROUND, $wall + self::AROUND] as $probe) {
            $instant = $wall - $zone->getOffset($this->utc->now()->setTimestamp($probe));
            if ($this->utc->now()->setTimestamp($instant)->setTimezone($zone)->format(self::WALL) === $time) {
                $showings[] = $instant;
            }
        }

        return $showings === [] ? null : $this->utc->now()->setTimestamp(min($showings));
    }

    /**
     * Get the first instant of a day of the shop, which is not midnight on a day whose midnight the clocks skip
     *
     * @param string $day `Y-m-d`
     * @return \DateTimeImmutable|null In UTC; null when the calendar has no such day
     */
    public function startOf(string $day): ?\DateTimeImmutable
    {
        foreach (self::FIRST_TIMES as $time) {
            $instant = $this->instantOf($day . 'T' . $time);
            if ($instant !== null) {
                return $instant;
            }
        }

        return null;
    }

    /**
     * Get the calendar day after a day
     *
     * @param string $day `Y-m-d`
     * @return string `Y-m-d`
     */
    public function dayAfter(string $day): string
    {
        [$year, $month, $date] = array_map(static fn (string $part): int => (int)$part, explode('-', $day)) + [0, 1, 1];

        return $this->utc->now()->setDate($year, $month, $date + 1)->format(self::CALENDAR_DAY);
    }

    /**
     * Get the day of the shop's calendar an instant falls on
     *
     * @param string|null $instant A stored UTC instant, or null for today
     * @return string The day in the shop's calendar, Y-m-d
     */
    public function dayOf(?string $instant): string
    {
        $now = $this->utc->now();
        $at = $instant === null ? $now : $now->modify($instant);
        if ($at === false) {
            throw new \LogicException('Invalid stored version instant.');
        }

        return $at->setTimezone($this->zoneOfShop())->format(self::CALENDAR_DAY);
    }

    /**
     * Get the name of the time zone the shop's times are read in, such as `Europe/Berlin`
     *
     * @return string
     */
    public function zone(): string
    {
        return $this->zoneOfShop()->getName();
    }

    /**
     * The time zone of the shop's default scope
     *
     * @return \DateTimeZone
     */
    private function zoneOfShop(): \DateTimeZone
    {
        return $this->clocks->forStore(self::DEFAULT_SCOPE)->now()->getTimezone();
    }
}
