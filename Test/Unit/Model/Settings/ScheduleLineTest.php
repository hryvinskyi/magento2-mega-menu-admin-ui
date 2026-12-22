<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Settings;

use Hryvinskyi\AdminUi\Api\Page\PluralPhrasesInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\SwitchFacts;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\VisibleSwitches;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\ScheduleLine;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduledWorkInterface;
use Magento\Framework\Phrase;
use Magento\Framework\Stdlib\DateTime\TimezoneInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The "Schedule" row: how long ago the engine's every-minute check last finished, in the largest whole unit, and the
 * first switch to come after now, its time in the admin's time zone
 *
 * The admin's time zone is Europe/Berlin here; a count takes the English `one` form at 1 and `other` otherwise.
 */
class ScheduleLineTest extends TestCase
{
    private const NOW = '2026-11-18 09:42:00';
    private const MAIN_MENU = 7;
    private const NOTHING = 'Nothing is scheduled.';

    /**
     * @return array<string, array{string|null, string}>
     */
    public static function lastRuns(): array
    {
        return [
            'never' => [null, 'Cron has not run yet. A campaign takes over when it does.'],
            'one second ago' => ['2026-11-18 09:41:59', 'Cron ran 1 second ago.'],
            'the last whole second before a minute' => ['2026-11-18 09:41:01', 'Cron ran 59 seconds ago.'],
            'a minute ago, the first minute' => ['2026-11-18 09:41:00', 'Cron ran 1 minute ago.'],
            'a second short of an hour, in whole minutes' => ['2026-11-18 08:42:01', 'Cron ran 59 minutes ago.'],
            'an hour ago, the first hour' => ['2026-11-18 08:42:00', 'Cron ran 1 hour ago.'],
            'a second short of four hours, in whole hours' => ['2026-11-18 05:42:01', 'Cron ran 3 hours ago.'],
            'a finish stamped after now reads as just now' => ['2026-11-18 09:42:03', 'Cron ran 0 seconds ago.'],
        ];
    }

    #[DataProvider('lastRuns')]
    public function testTheRowSaysHowLongAgoCronLastRan(?string $lastRunAt, string $expected): void
    {
        self::assertSame([$expected, self::NOTHING], $this->line($lastRunAt, null)->lines(null, null));
    }

    /**
     * @return array<string, array{0:string, 1:bool, 2:string, 3:int|null, 4:string, 5?:string}>
     */
    public static function nextSwitches(): array
    {
        return [
            'a campaign takes over next' => [
                VersionInterface::KIND_CAMPAIGN,
                true,
                'Black Friday',
                null,
                'Next switch: Black Friday takes over in Main menu on Fri 27 Nov at 00:00.',
            ],
            'a campaign hands back next' => [
                VersionInterface::KIND_CAMPAIGN,
                false,
                'Black Friday',
                null,
                'Next switch: Black Friday hands back in Main menu on Fri 27 Nov at 00:00.',
            ],
            'a regular version takes over next' => [
                VersionInterface::KIND_REGULAR,
                true,
                '',
                4,
                'Next switch: version 4 takes over in Main menu on Fri 27 Nov at 00:00.',
            ],
            'a regular version changes while a campaign continues' => [
                VersionInterface::KIND_REGULAR,
                true,
                '',
                4,
                'Next switch: version 4 starts in Main menu on Fri 27 Nov at 00:00. Winter continues.',
                'Winter',
            ],
        ];
    }

    #[DataProvider('nextSwitches')]
    public function testTheRowNamesTheFirstSwitchToCome(
        string $kind,
        bool $start,
        string $name,
        ?int $number,
        string $expected,
        ?string $campaign = null
    ): void {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getKind')->willReturn($kind);
        $version->method('getName')->willReturn($name);
        $version->method('getNumber')->willReturn($number);
        $switch = $this->createStub(SwitchInterface::class);
        $switch->method('getMenuId')->willReturn(self::MAIN_MENU);
        $switch->method('getAt')->willReturn('2026-11-26 23:00:00');
        $switch->method('getVersion')->willReturn($version);
        $switch->method('isStart')->willReturn($start);

        self::assertSame(
            ['Cron ran 40 seconds ago.', $expected],
            $this->line('2026-11-18 09:41:20', $switch, $campaign)->lines(null, null)
        );
    }

    /**
     * The row over a check that last finished at an instant and a schedule whose first switch after now is given
     *
     * @param string|null $lastRunAt
     * @param SwitchInterface|null $next
     * @param string|null $campaign
     * @return ScheduleLine
     */
    private function line(?string $lastRunAt, ?SwitchInterface $next, ?string $campaign = null): ScheduleLine
    {
        $work = $this->createStub(ScheduledWorkInterface::class);
        $work->method('lastRunAt')->willReturn($lastRunAt);

        $schedule = $this->createStub(ScheduleInterface::class);
        if ($campaign !== null) {
            $winner = $this->createStub(VersionInterface::class);
            $winner->method('getKind')->willReturn(VersionInterface::KIND_CAMPAIGN);
            $winner->method('getName')->willReturn($campaign);
            $schedule->method('liveAt')->willReturnMap([[self::MAIN_MENU, '2026-11-26 23:00:00', $winner]]);
        }
        $coming = $this->createStub(VisibleSwitches::class);
        $coming->method('next')->willReturnCallback(static fn (string $instant): ?array =>
            $instant === self::NOW && $next !== null ? ['switch' => $next, 'menu' => 'Main menu'] : null);

        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable(self::NOW, new \DateTimeZone('UTC')));

        $plurals = $this->createStub(PluralPhrasesInterface::class);
        $plurals->method('sentence')->willReturnCallback(
            static fn (int|float $count, Phrase $one, Phrase $other): string => $count === 1
                ? $one->render()
                : $other->render()
        );

        return new ScheduleLine(
            $work,
            $schedule,
            $coming,
            new SwitchFacts(new AdminDates($this->berlin(), $clock)),
            $clock,
            $plurals
        );
    }

    /**
     * Formats an instant given in UTC with its ICU pattern, in English, in the time zone of Berlin
     *
     * @return TimezoneInterface
     */
    private function berlin(): TimezoneInterface
    {
        $timezone = $this->createStub(TimezoneInterface::class);
        $timezone->method('formatDateTime')->willReturnCallback(
            static fn (
                mixed $date,
                mixed $dateType = null,
                mixed $timeType = null,
                mixed $locale = null,
                mixed $zone = null,
                mixed $pattern = null
            ): string => (string) \IntlDateFormatter::formatObject(
                (new \DateTimeImmutable(is_string($date) ? $date : '', new \DateTimeZone('UTC')))
                    ->setTimezone(new \DateTimeZone('Europe/Berlin')),
                is_string($pattern) ? $pattern : '',
                'en_US'
            )
        );

        return $timezone;
    }
}
