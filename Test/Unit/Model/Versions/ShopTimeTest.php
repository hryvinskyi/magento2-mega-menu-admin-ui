<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Clock\ClockInterface;

/**
 * A time the admin picks is the shop's own time, on a half hour: it is read as the instant the shop's clocks show
 * it, and a time they never show is no time at all
 *
 * When the clocks go back, an hour is shown twice; the time is the first of the two, the moment the shop's clocks
 * first reach it. When they go forward, an hour is never shown, and a time inside it is refused rather than moved.
 */
class ShopTimeTest extends TestCase
{
    private const SHOP_ZONE = 'Europe/Berlin';

    /**
     * @return array<string, array{string, string|null}>
     */
    public static function times(): array
    {
        return [
            'a half hour in winter, an hour ahead of UTC' => ['2026-11-27T09:30', '2026-11-27 08:30:00'],
            'a quarter hour, which is no half hour' => ['2026-11-27T09:15', null],
            'a time not written as a date and a time of day' => ['27.11.2026 09:30', null],
            'a day the calendar has not' => ['2026-02-30T10:00', null],
            'an hour no clock reaches' => ['2026-11-27T24:00', null],
            'a time skipped when the clocks go forward' => ['2026-03-29T02:30', null],
            'a time shown twice when the clocks go back, at its first showing' => [
                '2026-10-25T02:30',
                '2026-10-25 00:30:00',
            ],
        ];
    }

    public function testThePreviewDayUsesTheShopCalendarAtTakeoverOrTodayWithoutDates(): void
    {
        $times = $this->shopTime();
        self::assertSame('2026-07-02', $times->dayOf('2026-07-01 22:00:00'));
        self::assertSame('2026-11-18', $times->dayOf(null));
    }

    public function testADayWhoseMidnightTheClocksSkipStartsAtTheFirstTimeTheyShow(): void
    {
        $start = $this->shopTime('Africa/Cairo')->startOf('2026-04-24');

        self::assertSame('2026-04-23 22:00:00', $start?->format('Y-m-d H:i:s'));
    }

    #[DataProvider('times')]
    public function testATimeOfTheShopIsTheInstantItsClocksFirstShowIt(string $time, ?string $instant): void
    {
        $read = $this->shopTime()->instantOf($time);

        self::assertSame(
            $instant,
            $read?->format('Y-m-d H:i:s'),
            'the instant, in UTC, at which the shop\'s clocks show the time'
        );
        self::assertSame($instant === null ? null : 'UTC', $read?->getTimezone()->getName());
    }

    /**
     * The shop's times over a shop whose default scope keeps the time of a zone
     *
     * @param string $zone
     * @return ShopTime
     */
    private function shopTime(string $zone = self::SHOP_ZONE): ShopTime
    {
        $shopClock = $this->createStub(ClockInterface::class);
        $shopClock->method('now')->willReturn(
            new \DateTimeImmutable('2026-11-18 10:42:00', new \DateTimeZone($zone))
        );
        $clocks = $this->createMock(StoreClocksInterface::class);
        $clocks->method('forStore')->with(0)->willReturn($shopClock);
        $utc = $this->createStub(UtcClockInterface::class);
        $utc->method('now')->willReturn(new \DateTimeImmutable('2026-11-18 09:42:00', new \DateTimeZone('UTC')));

        return new ShopTime($clocks, $utc);
    }
}
