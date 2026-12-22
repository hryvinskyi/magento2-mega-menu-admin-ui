<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuApi\Api\Click\ClickReportInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\OpeningReportInterface;

/**
 * What was counted in the days of a report, added up over its store views
 *
 * Every series has one number for each day and ends with the last day of the report. The clicks of a link and the
 * openings go back as far as the report does. The clicks of the whole menu go back twice as far, so that the longest
 * period has one before it to be compared with.
 *
 * @phpstan-import-type Period from ReportPeriod
 * @phpstan-import-type StoreDays from ReportPeriod
 * @phpstan-type Counts array{wide: array<int, int>, phone: array<int, int>, ...}
 * @phpstan-type Series array{wide: list<int>, phone: list<int>}
 * @phpstan-type LinkSeries array{top: string, link: string, wide: list<int>, phone: list<int>}
 * @phpstan-type Openings array{since: string|null, opens: Series, followed: Series}
 * @phpstan-type History array{clicks: Series, links: list<LinkSeries>, openings: Openings}
 */
class ClickHistory
{
    /**
     * @param ClickReportInterface $clicks
     * @param OpeningReportInterface $openings
     * @param CalendarDays $calendar
     */
    public function __construct(
        private readonly ClickReportInterface $clicks,
        private readonly OpeningReportInterface $openings,
        private readonly CalendarDays $calendar
    ) {
    }

    /**
     * Read what was counted for a menu
     *
     * @param int $menu
     * @param Period $period
     * @return History
     */
    public function of(int $menu, array $period): array
    {
        $length = $this->calendar->between($period['since'], $period['to']) + 1;
        $compared = min($length, 2 * ReportPeriod::DAYS);
        $shown = min($length, ReportPeriod::DAYS);
        $all = $this->nothing($compared);
        $links = [];
        foreach ($period['stores'] as $store => $last) {
            $rows = $this->clicks->daily($menu, [$store], $this->calendar->before($last, $compared - 1), $last);
            foreach ($rows as $row) {
                $ago = $this->calendar->between($row['day'], $last);
                $screen = $row['phone'] ? 'phone' : 'wide';
                $all[$screen][$compared - 1 - $ago] += $row['clicks'];
                if ($ago < $shown) {
                    $key = $row['top'] . "\0" . $row['link'];
                    $links[$key] ??= ['top' => $row['top'], 'link' => $row['link']] + $this->nothing($shown);
                    $links[$key][$screen][$shown - 1 - $ago] += $row['clicks'];
                }
            }
        }

        return [
            'clicks' => $this->series($all),
            'links' => array_values(array_map(
                fn (array $link): array => ['top' => $link['top'], 'link' => $link['link']] + $this->series($link),
                $links
            )),
            'openings' => $this->opened($menu, $period['stores'], $shown),
        ];
    }

    /**
     * Read how often a submenu was opened, and how often that led to a click inside it
     *
     * @param int $menu
     * @param StoreDays $stores
     * @param int $length
     * @return Openings
     */
    private function opened(int $menu, array $stores, int $length): array
    {
        $opens = $followed = $this->nothing($length);
        foreach ($stores as $store => $last) {
            $rows = $this->openings->daily($menu, [$store], $this->calendar->before($last, $length - 1), $last);
            foreach ($rows as $row) {
                $day = $length - 1 - $this->calendar->between($row['day'], $last);
                $screen = $row['phone'] ? 'phone' : 'wide';
                $opens[$screen][$day] += $row['opens'];
                $followed[$screen][$day] += $row['followed'];
            }
        }

        return [
            'since' => $this->openings->since($menu, array_keys($stores)),
            'opens' => $this->series($opens),
            'followed' => $this->series($followed),
        ];
    }

    /**
     * Days without anything counted
     *
     * @param int $length
     * @return array{wide: array<int, int>, phone: array<int, int>}
     */
    private function nothing(int $length): array
    {
        return ['wide' => array_fill(0, $length, 0), 'phone' => array_fill(0, $length, 0)];
    }

    /**
     * The days in their order
     *
     * @param Counts $days
     * @return Series
     */
    private function series(array $days): array
    {
        return ['wide' => array_values($days['wide']), 'phone' => array_values($days['phone'])];
    }
}
