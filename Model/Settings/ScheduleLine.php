<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\SwitchFacts;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\VisibleSwitches;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduledWorkInterface;
use Magento\Framework\Phrase;

/**
 * The "Schedule" row: how long ago cron last finished the engine's every-minute check, and the first switch to come
 * that visitors will see
 *
 * A campaign switches only when that check runs, so the two belong in one row. The time since the check is told in
 * its largest whole unit — seconds under a minute, minutes under an hour, hours beyond — and the switch's time in
 * the admin's locale and time zone.
 */
class ScheduleLine implements StatusLineInterface
{
    private const MINUTE = 60;
    private const HOUR = 3600;
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param ScheduledWorkInterface $work
     * @param ScheduleInterface $schedule
     * @param VisibleSwitches $coming
     * @param SwitchFacts $switches
     * @param UtcClockInterface $clock
     * @param PluralPhrasesInterface $plurals
     */
    public function __construct(
        private readonly ScheduledWorkInterface $work,
        private readonly ScheduleInterface $schedule,
        private readonly VisibleSwitches $coming,
        private readonly SwitchFacts $switches,
        private readonly UtcClockInterface $clock,
        private readonly PluralPhrasesInterface $plurals
    ) {
    }

    /**
     * @inheritDoc
     */
    public function lines(?int $websiteId, ?int $storeId): array
    {
        $now = $this->clock->now();

        return [$this->lastRun($now), $this->nextSwitch($now)];
    }

    /**
     * How long ago the check last finished
     *
     * @param \DateTimeImmutable $now
     * @return string
     */
    private function lastRun(\DateTimeImmutable $now): string
    {
        $lastRunAt = $this->work->lastRunAt();
        // The clock's instant moved to the stamp: both are then read in UTC, whatever PHP's own time zone is
        $finished = $lastRunAt === null ? false : $now->modify($lastRunAt);
        if ($finished === false) {
            return (string) __('Cron has not run yet. A campaign takes over when it does.');
        }

        $seconds = max(0, $now->getTimestamp() - $finished->getTimestamp());
        if ($seconds < self::MINUTE) {
            return $this->plurals->sentence(
                $seconds,
                __('Cron ran %1 second ago.', $seconds),
                __('Cron ran %1 seconds ago.', $seconds)
            );
        }
        if ($seconds < self::HOUR) {
            $minutes = intdiv($seconds, self::MINUTE);

            return $this->plurals->sentence(
                $minutes,
                __('Cron ran %1 minute ago.', $minutes),
                __('Cron ran %1 minutes ago.', $minutes)
            );
        }
        $hours = intdiv($seconds, self::HOUR);

        return $this->plurals->sentence(
            $hours,
            __('Cron ran %1 hour ago.', $hours),
            __('Cron ran %1 hours ago.', $hours)
        );
    }

    /**
     * The first switch after now that visitors will see, across all menus
     *
     * @param \DateTimeImmutable $now
     * @return string
     */
    private function nextSwitch(\DateTimeImmutable $now): string
    {
        $next = $this->coming->next($now->format(self::INSTANT));
        if ($next === null) {
            return (string) __('Nothing is scheduled.');
        }

        ['switch' => $switch, 'menu' => $menu] = $next;
        $facts = $this->switches->of($switch, $this->schedule);
        /** @var array<string, Phrase> $sentences what the switch is → its sentence */
        $sentences = [
            SwitchFacts::TAKES_OVER => __(
                'Next switch: %1 takes over in %2 on %3 at %4.',
                $facts['name'],
                $menu,
                $facts['day'],
                $facts['time']
            ),
            SwitchFacts::ENDS => __(
                'Next switch: %1 hands back in %2 on %3 at %4.',
                $facts['name'],
                $menu,
                $facts['day'],
                $facts['time']
            ),
            SwitchFacts::BASE => __(
                'Next switch: version %1 starts in %2 on %3 at %4. %5 continues.',
                (string) $facts['number'],
                $menu,
                $facts['day'],
                $facts['time'],
                $facts['name']
            ),
            SwitchFacts::VERSION => __(
                'Next switch: version %1 takes over in %2 on %3 at %4.',
                (string) $facts['number'],
                $menu,
                $facts['day'],
                $facts['time']
            ),
        ];

        return (string) ($sentences[$facts['code']]
            ?? throw new \UnexpectedValueException('A switch of no known kind: ' . $facts['code']));
    }
}
