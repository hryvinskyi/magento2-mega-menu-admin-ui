<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DaySpans;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Which moments of a shop day answer for it: today answers for now, and any other day is cut where what is live
 * changes inside it, so each part is asked about once and the hours between the parts are known
 */
class DaySpansTest extends TestCase
{
    private const NOW = '2026-11-18 09:42:00';
    private const DAY = ['day' => '2026-11-27', 'start' => '2026-11-26 23:00:00', 'end' => '2026-11-27 23:00:00'];
    private const TODAY = ['day' => '2026-11-18', 'start' => '2026-11-17 23:00:00', 'end' => '2026-11-18 23:00:00'];

    /**
     * @return array<string, array{
     *     array{day: string, start: string, end: string},
     *     list<string>,
     *     list<array{at: string, from: string|null, until: string|null}>
     * }>
     */
    public static function days(): array
    {
        $whole = [['at' => self::DAY['start'], 'from' => null, 'until' => null]];

        return [
            'today, however many changes it holds' => [
                self::TODAY,
                ['2026-11-18 05:00:00', '2026-11-18 20:00:00'],
                [['at' => self::NOW, 'from' => null, 'until' => null]],
            ],
            'a change inside the day' => [
                self::DAY,
                ['2026-11-27 05:00:00'],
                [
                    ['at' => self::DAY['start'], 'from' => null, 'until' => '2026-11-27 05:00:00'],
                    ['at' => '2026-11-27 05:00:00', 'from' => '2026-11-27 05:00:00', 'until' => null],
                ],
            ],
            'two changes inside the day' => [
                self::DAY,
                ['2026-11-27 05:00:00', '2026-11-27 17:00:00'],
                [
                    ['at' => self::DAY['start'], 'from' => null, 'until' => '2026-11-27 05:00:00'],
                    [
                        'at' => '2026-11-27 05:00:00',
                        'from' => '2026-11-27 05:00:00',
                        'until' => '2026-11-27 17:00:00',
                    ],
                    ['at' => '2026-11-27 17:00:00', 'from' => '2026-11-27 17:00:00', 'until' => null],
                ],
            ],
            'a change at the very start of the day' => [self::DAY, [self::DAY['start']], $whole],
            'a change at the very start of the day after' => [self::DAY, [self::DAY['end']], $whole],
        ];
    }

    /**
     * @param array{day: string, start: string, end: string} $day
     * @param list<string> $switches The instants at which what is live changes, soonest first
     * @param list<array{at: string, from: string|null, until: string|null}> $expected
     */
    #[DataProvider('days')]
    public function testADayIsCutWhereWhatIsLiveChangesInsideItAndTodayAnswersForNow(
        array $day,
        array $switches,
        array $expected
    ): void {
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('nextSwitchAfter')->willReturnCallback(
            static function (int $menuId, string $instant) use ($switches): ?string {
                foreach ($switches as $switch) {
                    if ($menuId === 7 && $switch > $instant) {
                        return $switch;
                    }
                }

                return null;
            }
        );
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable(self::NOW, new \DateTimeZone('UTC')));

        self::assertSame($expected, (new DaySpans($schedule, $clock))->of(7, $day));
    }
}
