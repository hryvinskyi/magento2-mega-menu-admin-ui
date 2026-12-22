<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionHistoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;

/**
 * What was live on each day of a report
 *
 * A day belongs to what was live at its end, today to what is live now, in the time of the first store view of the
 * report. The schedule reads every version to answer, so it is asked only where what is live changes.
 *
 * The shop keeps a limited number of versions, and the schedule knows nothing of the days before the oldest of them.
 * Such a day takes the version its clicks were counted for, a day without clicks the one of the day before it.
 *
 * @phpstan-import-type Period from ReportPeriod
 * @phpstan-type LiveVersion array{id: int, name: string, number: int|null, campaign: bool}
 */
class LiveDays
{
    private const INSTANT = 'Y-m-d H:i:s';

    /** Stands for a version that is neither kept nor named by a click */
    private const FORGOTTEN = 0;

    /**
     * @param ScheduleInterface $schedule
     * @param ClickVersionHistoryInterface $counted
     * @param MenuVersionsInterface $versions
     * @param StoreClocksInterface $clocks
     * @param CalendarDays $calendar
     */
    public function __construct(
        private readonly ScheduleInterface $schedule,
        private readonly ClickVersionHistoryInterface $counted,
        private readonly MenuVersionsInterface $versions,
        private readonly StoreClocksInterface $clocks,
        private readonly CalendarDays $calendar
    ) {
    }

    /**
     * Name the version of each day
     *
     * @param int $menu
     * @param Period $period
     * @param \DateTimeImmutable $now
     * @return array{days: list<int>, versions: list<LiveVersion>} The version id of each day from the first to the
     *     last, and each of these versions once, with an empty name and no number where it is no longer kept
     */
    public function of(int $menu, array $period, \DateTimeImmutable $now): array
    {
        $length = $this->calendar->between($period['from'], $period['to']);
        $zone = $this->clocks->forStore(array_key_first($period['stores']))->now()->getTimezone();
        $utc = $now->getTimezone();
        $last = $now->format(self::INSTANT);
        $days = $known = $unknown = [];
        $version = null;
        $next = '';
        for ($ago = $length; $ago >= 0; $ago--) {
            $day = $this->calendar->before($period['to'], $ago);
            $end = min($last, $now->setTimezone($zone)->modify($day . ' 23:59:59')
                ->setTimezone($utc)->format(self::INSTANT));
            if ($next !== null && $next <= $end) {
                $version = $this->schedule->liveAt($menu, $end);
                $next = $this->schedule->nextSwitchAfter($menu, $end);
            }
            $days[$day] = $version?->getId();
            if ($version === null) {
                $unknown[] = $day;
            } else {
                $known[$version->getId()] = $version;
            }
        }
        if ($unknown !== []) {
            $counted = $this->countedVersions($menu, array_keys($period['stores']), $unknown[0], end($unknown));
            foreach ($this->versions->listOf($menu) as $kept) {
                $known[$kept->getId()] = $kept;
            }
            $before = self::FORGOTTEN;
            foreach ($unknown as $day) {
                $days[$day] = $before = $counted[$day] ?? $before;
            }
        }
        $ids = array_values(array_map(static fn (?int $id): int => $id ?? self::FORGOTTEN, $days));

        return [
            'days' => $ids,
            'versions' => array_map(
                fn (int $id): array => $this->version($id, $known[$id] ?? null),
                array_values(array_unique($ids))
            ),
        ];
    }

    /**
     * The newest version a click of each day was counted for, in any of the store views
     *
     * @param int $menu
     * @param list<int> $stores
     * @param string $from
     * @param string $to
     * @return array<string, int> Day => version id
     */
    private function countedVersions(int $menu, array $stores, string $from, string $to): array
    {
        $days = [];
        foreach ($stores as $store) {
            foreach ($this->counted->byDay($menu, $store, $from, $to) as $fact) {
                $days[$fact['day']] = max($days[$fact['day']] ?? self::FORGOTTEN, $fact['version']);
            }
        }

        return $days;
    }

    /**
     * Say what the page needs of a version
     *
     * @param int $id
     * @param VersionInterface|null $version Null when it is no longer kept
     * @return LiveVersion
     */
    private function version(int $id, ?VersionInterface $version): array
    {
        $campaign = $version?->getKind() === VersionInterface::KIND_CAMPAIGN;

        return [
            'id' => $id,
            'name' => $campaign ? $version->getName() : '',
            'number' => $version?->getNumber(),
            'campaign' => $campaign,
        ];
    }
}
