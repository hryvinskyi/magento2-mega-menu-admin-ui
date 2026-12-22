<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\CalendarDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ReportPeriod;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickReportInterface;
use PHPUnit\Framework\TestCase;

class ReportPeriodTest extends TestCase
{
    /** An instant at which it is 30 March in Warsaw and still 29 March in the other store views */
    private const NOW = '2026-03-29 22:30:00';

    public function testThePeriodEndsWithTheLastDayThatIsOverInEveryStoreView(): void
    {
        self::assertSame([
            'from' => '2025-12-29', 'to' => '2026-03-28', 'since' => '2025-06-01', 'today' => false,
            'stores' => [1 => '2026-03-28', 2 => '2026-03-28'],
        ], $this->period([1 => '2025-06-01', 2 => '2026-01-10', 3 => null]));
    }

    public function testCountingThatBeganInsideThePeriodShortensIt(): void
    {
        $period = $this->period([2 => '2026-03-20', 1 => '2026-03-25']);
        self::assertSame(['2026-03-20', '2026-03-20'], [$period['from'] ?? null, $period['since'] ?? null]);
    }

    public function testAStoreViewThatBeganTodayWaitsForItsFirstWholeDayWhileAnotherHasOne(): void
    {
        $period = $this->period([1 => '2026-03-29', 2 => '2026-03-29']);
        self::assertSame([
            'from' => '2026-03-29', 'to' => '2026-03-29', 'since' => '2026-03-29', 'today' => false,
            'stores' => [1 => '2026-03-29'],
        ], $period);
    }

    public function testTheFirstDayIsReportedAsItGoesWhenNoStoreViewHasAWholeOne(): void
    {
        self::assertSame([
            'from' => '2026-03-30', 'to' => '2026-03-30', 'since' => '2026-03-30', 'today' => true,
            'stores' => [1 => '2026-03-30', 2 => '2026-03-29'],
        ], $this->period([1 => '2026-03-30', 2 => '2026-03-29']));
    }

    public function testThereIsNoPeriodBeforeTheFirstClick(): void
    {
        self::assertNull($this->period([1 => null, 2 => null]));
    }

    /**
     * @param array<int, string|null> $began Store view => its first day with a click
     * @return array{from: string, to: string, since: string, today: bool, stores: array<int, string>}|null
     */
    private function period(array $began): ?array
    {
        $clocks = new ZonedClocks(self::NOW, [1 => 'Europe/Warsaw']);
        $report = $this->createStub(ClickReportInterface::class);
        $report->method('since')->willReturnCallback(
            static function (int $menu, array $stores) use ($began): ?string {
                $days = array_filter(
                    $began,
                    static fn (int $store): bool => in_array($store, $stores, true),
                    ARRAY_FILTER_USE_KEY
                );

                return array_values($days)[0] ?? null;
            }
        );

        return (new ReportPeriod($clocks, $report, new CalendarDays()))->of(7, array_keys($began), $clocks->now());
    }
}
