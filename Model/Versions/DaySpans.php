<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;

/**
 * The parts of a shop day in each of which one thing is live
 *
 * Today answers for now, as that is what a visitor gets when the panel is read. Any other day is cut at every
 * instant inside it at which what is live changes: the first part holds from the start of the day, the last to its
 * end. A change at the very start of the day belongs to the day as a whole, and one at its end to the next.
 *
 * @phpstan-type DayShape array{day: string, start: string, end: string}
 * @phpstan-type SpanShape array{at: string, from: string|null, until: string|null}
 */
class DaySpans
{
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param ScheduleInterface $schedule
     * @param UtcClockInterface $clock
     */
    public function __construct(
        private readonly ScheduleInterface $schedule,
        private readonly UtcClockInterface $clock
    ) {
    }

    /**
     * Get the parts of a day of a menu
     *
     * @param int $menuId
     * @param DayShape $day The day, its first instant and the first instant of the next, in UTC
     * @return non-empty-list<SpanShape> In time order: `at` is an instant of the part to ask about, `from` and
     *     `until` the changes it lies between, each null where the part reaches the edge of the day
     */
    public function of(int $menuId, array $day): array
    {
        $now = $this->clock->now()->format(self::INSTANT);
        if ($now >= $day['start'] && $now < $day['end']) {
            return [['at' => $now, 'from' => null, 'until' => null]];
        }

        $spans = [];
        $from = null;
        do {
            $at = $from ?? $day['start'];
            $next = $this->schedule->nextSwitchAfter($menuId, $at);
            $until = $next !== null && $next < $day['end'] ? $next : null;
            $spans[] = ['at' => $at, 'from' => $from, 'until' => $until];
            $from = $until;
        } while ($from !== null);

        return $spans;
    }
}
