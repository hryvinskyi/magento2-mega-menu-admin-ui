<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickReportInterface;

/**
 * The days a report speaks about, the same calendar days for every store view it adds up
 *
 * They end with the last day that is over in every store view with a whole counted day. Only while none has one,
 * the report is of today so far, each store view's own.
 *
 * @phpstan-type StoreDays non-empty-array<int, string>
 * @phpstan-type Period array{from: string, to: string, since: string, today: bool, stores: StoreDays}
 */
class ReportPeriod
{
    /** The longest period the page offers, in days */
    public const DAYS = 90;

    /**
     * @param StoreClocksInterface $clocks
     * @param ClickReportInterface $report
     * @param CalendarDays $calendar
     */
    public function __construct(
        private readonly StoreClocksInterface $clocks,
        private readonly ClickReportInterface $report,
        private readonly CalendarDays $calendar
    ) {
    }

    /**
     * Find the days to report on
     *
     * @param int $menu
     * @param list<int> $stores
     * @param \DateTimeImmutable $now
     * @return Period|null `since` is the first day with a click, `stores` the last day to read for each store view
     *     that has something in these days; null when nothing was counted
     */
    public function of(int $menu, array $stores, \DateTimeImmutable $now): ?array
    {
        $began = $today = $over = [];
        foreach ($stores as $store) {
            $since = $this->report->since($menu, [$store]);
            if ($since === null) {
                continue;
            }
            $day = $now->setTimezone($this->clocks->forStore($store)->now()->getTimezone())->format('Y-m-d');
            $yesterday = $this->calendar->before($day, 1);
            $today[$store] = $day;
            if ($since <= $yesterday) {
                $began[$store] = $since;
                $over[$store] = $yesterday;
            }
        }
        if ($today === []) {
            return null;
        }
        if ($began === [] || $over === []) {
            $day = max($today);

            return ['from' => $day, 'to' => $day, 'since' => $day, 'today' => true, 'stores' => $today];
        }
        $since = min($began);
        $to = min($over);

        return [
            'from' => max($since, $this->calendar->before($to, self::DAYS - 1)),
            'to' => $to,
            'since' => $since,
            'today' => false,
            'stores' => array_fill_keys(array_keys($over), $to),
        ];
    }
}
