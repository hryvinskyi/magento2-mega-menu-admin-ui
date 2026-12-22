<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\CalendarDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClickHistory;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickReportInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\OpeningReportInterface;
use PHPUnit\Framework\TestCase;

class ClickHistoryTest extends TestCase
{
    /** Three days, the last of them the 28th */
    private const PERIOD = [
        'from' => '2026-03-26', 'to' => '2026-03-28', 'since' => '2026-03-26', 'today' => false,
        'stores' => [1 => '2026-03-28', 2 => '2026-03-28'],
    ];

    public function testTheStoreViewsAreAddedUpDayByDayForEachLinkAndScreen(): void
    {
        $history = $this->history([
            [1, '2026-03-28', '12', '12', false, 3], [2, '2026-03-28', '12', '12', false, 4],
            [2, '2026-03-26', '12', 'i_totes', true, 5], [1, '2026-03-26', '12', '12', true, 1],
        ]);
        self::assertSame(['wide' => [0, 0, 7], 'phone' => [6, 0, 0]], $history['clicks']);
        self::assertSame([
            ['top' => '12', 'link' => '12', 'wide' => [0, 0, 7], 'phone' => [1, 0, 0]],
            ['top' => '12', 'link' => 'i_totes', 'wide' => [0, 0, 0], 'phone' => [5, 0, 0]],
        ], $history['links']);
    }

    public function testTheDaysBeforeThePeriodAreKeptAsTotalsToCompareWith(): void
    {
        $period = ['from' => '2025-12-29', 'since' => '2025-06-01'] + self::PERIOD;
        $history = $this->history([
            [1, '2025-09-29', 'a', 'a', false, 100], [1, '2025-09-30', 'a', 'a', false, 2],
            [1, '2025-12-28', 'a', 'a', false, 3], [1, '2025-12-29', 'a', 'a', false, 4],
        ], $period);
        $days = $history['clicks']['wide'];
        self::assertSame([180, 2, 3, 4], [count($days), $days[0], $days[89], $days[90]]);
        self::assertSame([90, 4], [count($history['links'][0]['wide']), array_sum($history['links'][0]['wide'])]);
    }

    public function testOnTheFirstDayEachStoreViewReportsItsOwnToday(): void
    {
        $period = [
            'from' => '2026-03-30', 'to' => '2026-03-30', 'since' => '2026-03-30', 'today' => true,
            'stores' => [1 => '2026-03-30', 2 => '2026-03-29'],
        ];
        $history = $this->history([
            [1, '2026-03-30', 'a', 'a', true, 2], [2, '2026-03-29', 'a', 'a', true, 3],
        ], $period);
        self::assertSame(['wide' => [0], 'phone' => [5]], $history['clicks']);
    }

    public function testOpeningsAreAddedUpBesideTheClicksWithTheDayTheyBeganOn(): void
    {
        $history = $this->history([], self::PERIOD, [
            [1, '2026-03-27', true, 9, 4], [2, '2026-03-27', true, 1, 2], [2, '2026-03-28', false, 6, 5],
        ]);
        self::assertSame([
            'since' => '2026-03-27',
            'opens' => ['wide' => [0, 0, 6], 'phone' => [0, 10, 0]],
            'followed' => ['wide' => [0, 0, 5], 'phone' => [0, 6, 0]],
        ], $history['openings']);
    }

    /**
     * Read the totals of a menu from two tables that hold the given rows
     *
     * @param list<array{int, string, string, string, bool, int}> $clicks Store view, day, bar item, link, phone, clicks
     * @param array{from: string, to: string, since: string, today: bool, stores: non-empty-array<int, string>} $period
     * @param list<array{int, string, bool, int, int}> $openings Store view, day, phone, opened, followed
     * @return array{
     *     clicks: array{wide: list<int>, phone: list<int>},
     *     links: list<array{top: string, link: string, wide: list<int>, phone: list<int>}>,
     *     openings: array{
     *         since: string|null,
     *         opens: array{wide: list<int>, phone: list<int>},
     *         followed: array{wide: list<int>, phone: list<int>}
     *     }
     * }
     */
    private function history(array $clicks, array $period = self::PERIOD, array $openings = []): array
    {
        $report = $this->createStub(ClickReportInterface::class);
        $report->method('daily')->willReturnCallback(
            static function (int $menu, array $stores, string $from, string $to) use ($clicks): array {
                $rows = [];
                foreach ($clicks as [$store, $day, $top, $link, $phone, $count]) {
                    if (in_array($store, $stores, true) && $day >= $from && $day <= $to) {
                        $rows[] = ['day' => $day, 'storeId' => $store, 'top' => $top, 'link' => $link,
                            'phone' => $phone, 'clicks' => $count];
                    }
                }

                return $rows;
            }
        );
        $opened = $this->createStub(OpeningReportInterface::class);
        $opened->method('since')->willReturn($openings[0][1] ?? null);
        $opened->method('daily')->willReturnCallback(
            static function (int $menu, array $stores, string $from, string $to) use ($openings): array {
                $rows = [];
                foreach ($openings as [$store, $day, $phone, $opens, $followed]) {
                    if (in_array($store, $stores, true) && $day >= $from && $day <= $to) {
                        $rows[] = ['day' => $day, 'storeId' => $store, 'top' => 'a', 'phone' => $phone,
                            'opens' => $opens, 'followed' => $followed];
                    }
                }

                return $rows;
            }
        );

        return (new ClickHistory($report, $opened, new CalendarDays()))->of(7, $period);
    }
}
