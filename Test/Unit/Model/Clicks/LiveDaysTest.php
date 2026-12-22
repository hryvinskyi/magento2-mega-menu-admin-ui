<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\CalendarDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\LiveDays;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionHistoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

class LiveDaysTest extends TestCase
{
    private const NOW = '2026-03-10 09:00:00';

    /** Four whole days, the last of them the 9th */
    private const PERIOD = [
        'from' => '2026-03-06', 'to' => '2026-03-09', 'since' => '2025-01-01', 'today' => false,
        'stores' => [1 => '2026-03-09', 2 => '2026-03-09'],
    ];

    public function testADayBelongsToWhatWasLiveAtItsEndInTheStoreViewsTime(): void
    {
        $live = $this->live([
            '2026-01-01 00:00:00' => $this->regular(5, 14),
            '2026-03-07 22:59:59' => $this->campaign(8, 'Spring sale'),
            '2026-03-08 23:00:00' => $this->regular(5, 14),
        ]);
        self::assertSame([5, 8, 8, 5], $live['days']);
        self::assertSame([
            ['id' => 5, 'name' => '', 'number' => 14, 'campaign' => false],
            ['id' => 8, 'name' => 'Spring sale', 'number' => null, 'campaign' => true],
        ], $live['versions']);
    }

    public function testTodayBelongsToWhatIsLiveNow(): void
    {
        $period = [
            'from' => '2026-03-10', 'to' => '2026-03-10', 'since' => '2026-03-10', 'today' => true,
            'stores' => [1 => '2026-03-10'],
        ];
        $live = $this->live([
            '2026-01-01 00:00:00' => $this->regular(5, 14), '2026-03-10 09:00:01' => $this->regular(6, 15),
        ], $period);
        self::assertSame([5], $live['days']);
    }

    public function testTheVersionsAreReadOnlyWhereWhatIsLiveChanges(): void
    {
        $asked = 0;
        $this->live([
            '2026-01-01 00:00:00' => $this->regular(5, 14), '2026-03-08 12:00:00' => $this->regular(6, 15),
        ], self::PERIOD, [], $asked);
        self::assertSame(2, $asked);
    }

    public function testADayOlderThanTheKeptVersionsTakesTheVersionItsClicksWereCountedFor(): void
    {
        $live = $this->live(
            ['2026-03-09 08:00:00' => $this->regular(5, 14)],
            self::PERIOD,
            [['2026-03-07', 2], ['2026-03-07', 3]]
        );
        self::assertSame([0, 3, 3, 5], $live['days']);
        self::assertSame([
            ['id' => 0, 'name' => '', 'number' => null, 'campaign' => false],
            ['id' => 3, 'name' => '', 'number' => null, 'campaign' => false],
            ['id' => 5, 'name' => '', 'number' => 14, 'campaign' => false],
        ], $live['versions']);
    }

    /**
     * Read the days of a menu whose schedule changes at the given instants
     *
     * @param array<string, VersionInterface> $switches Instant in UTC => what is live from it on
     * @param array{from: string, to: string, since: string, today: bool, stores: non-empty-array<int, string>} $period
     * @param list<array{string, int}> $counted Day and the version a click of that day was counted for
     * @param int $asked How often all versions were read
     * @return array{days: list<int>, versions: list<array{id: int, name: string, number: int|null, campaign: bool}>}
     */
    private function live(array $switches, array $period = self::PERIOD, array $counted = [], int &$asked = 0): array
    {
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('liveAt')->willReturnCallback(
            static function (int $menu, string $instant) use ($switches, &$asked): ?VersionInterface {
                $asked++;
                $live = null;
                foreach ($switches as $from => $version) {
                    $live = $from <= $instant ? $version : $live;
                }

                return $live;
            }
        );
        $schedule->method('nextSwitchAfter')->willReturnCallback(
            static function (int $menu, string $instant) use ($switches): ?string {
                foreach (array_keys($switches) as $from) {
                    if ($from > $instant) {
                        return $from;
                    }
                }

                return null;
            }
        );
        $history = $this->createStub(ClickVersionHistoryInterface::class);
        $history->method('byDay')->willReturnCallback(
            static fn (int $menu, int $store): array => $store !== 2 ? [] : array_map(
                static fn (array $fact): array => ['day' => $fact[0], 'phone' => false, 'version' => $fact[1]],
                $counted
            )
        );
        $kept = $this->createStub(MenuVersionsInterface::class);
        $kept->method('listOf')->willReturn(array_values($switches));
        $clocks = new ZonedClocks(self::NOW, [1 => 'Europe/Warsaw']);

        return (new LiveDays($schedule, $history, $kept, $clocks, new CalendarDays()))->of(7, $period, $clocks->now());
    }

    private function regular(int $id, int $number): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn($id);
        $version->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);
        $version->method('getNumber')->willReturn($number);

        return $version;
    }

    private function campaign(int $id, string $name): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn($id);
        $version->method('getKind')->willReturn(VersionInterface::KIND_CAMPAIGN);
        $version->method('getName')->willReturn($name);

        return $version;
    }
}
