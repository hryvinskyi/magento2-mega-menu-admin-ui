<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Magento\Framework\Stdlib\DateTime\TimezoneInterface;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A moment of another year than the shop's current one says its year, so nobody takes a date a year away for the near
 * one; which year it is, is the shop's own time to say
 */
#[CoversClass(AdminDates::class)]
class AdminDatesTest extends TestCase
{
    /**
     * @param string $instant
     * @param string $date
     * @param string $day
     * @return void
     */
    #[DataProvider('moments')]
    public function testSaysTheYearOnlyWhenItIsNotTheCurrentOne(string $instant, string $date, string $day): void
    {
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable('2026-12-22 09:42:00', new \DateTimeZone('UTC')));
        $timezone = $this->createStub(TimezoneInterface::class);
        $timezone->method('formatDateTime')->willReturnCallback(
            static fn (string $at, int $dates, int $times, ?string $locale, ?string $zone, string $pattern): string
                => (string)\IntlDateFormatter::formatObject(
                    (new \DateTimeImmutable($at, new \DateTimeZone('UTC')))
                        ->setTimezone(new \DateTimeZone('America/Los_Angeles')),
                    $pattern,
                    'en_US'
                )
        );
        $dates = new AdminDates($timezone, $clock);

        self::assertSame([$date, $day], [$dates->date($instant), $dates->day($instant)]);
    }

    /**
     * @return array<string, array{string, string, string}>
     */
    public static function moments(): array
    {
        return [
            'this year' => ['2026-11-27 12:00:00', '27 Nov', 'Fri 27 Nov'],
            'the shop\'s last evening of this year' => ['2027-01-01 07:59:59', '31 Dec', 'Thu 31 Dec'],
            'the shop\'s first moment of the next year' => ['2027-01-01 08:00:00', '1 Jan 2027', 'Fri 1 Jan 2027'],
            'the year before' => ['2025-11-27 12:00:00', '27 Nov 2025', 'Thu 27 Nov 2025'],
        ];
    }
}
