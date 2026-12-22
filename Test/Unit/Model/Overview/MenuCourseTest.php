<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\MenuCourse;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use PHPUnit\Framework\TestCase;

/**
 * What takes over from what, told up to the day the regular menu is back
 */
class MenuCourseTest extends TestCase
{
    private const MENU = 7;

    public function testTheCourseRunsFromCampaignToCampaignUntilTheRegularMenuIsBack(): void
    {
        $regular = ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00');
        $friday = ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-01 00:00:00');
        $gifts = ScheduleFixture::campaign(6, '2026-12-01 00:00:00', '2026-12-27 00:00:00');
        $course = $this->course([
            '2026-11-18 00:00:00' => $regular,
            '2026-11-27 00:00:00' => $friday,
            '2026-11-29 00:00:00' => $friday,
            '2026-12-01 00:00:00' => $gifts,
            '2026-12-27 00:00:00' => ScheduleFixture::regular(15, 15, '2026-11-29 00:00:00'),
            '2027-01-05 00:00:00' => ScheduleFixture::campaign(8, '2027-01-05 00:00:00', '2027-01-09 00:00:00'),
        ])->of(self::MENU, '2026-11-18 00:00:00');

        self::assertSame($regular, $course['live']);
        self::assertSame(
            [['2026-11-27 00:00:00', 5, false], ['2026-12-01 00:00:00', 6, false], ['2026-12-27 00:00:00', 15, true]],
            array_map(
                static fn (array $step): array => [$step['at'], $step['version']->getId(), $step['returns']],
                $course['steps']
            ),
            'A regular version published under a running campaign changes nothing a visitor is told about.'
        );
    }

    public function testANewRegularVersionIsNoReturnOfTheRegularMenu(): void
    {
        $course = $this->course([
            '2026-11-18 00:00:00' => ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00'),
            '2026-11-20 00:00:00' => ScheduleFixture::regular(15, 15, '2026-11-20 00:00:00'),
            '2026-11-27 00:00:00' => ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-01 00:00:00'),
        ])->of(self::MENU, '2026-11-18 00:00:00');

        self::assertSame([false, false], array_column($course['steps'], 'returns'));
    }

    /**
     * The course of a schedule told by what is live from each instant on
     *
     * @param array<string, VersionInterface> $live Instant → the version live from then, soonest first
     * @return MenuCourse
     */
    private function course(array $live): MenuCourse
    {
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('liveAt')->willReturnCallback(static function (int $menuId, string $at) use ($live) {
            $found = null;
            foreach ($live as $from => $version) {
                $found = $from <= $at ? $version : $found;
            }

            return $found;
        });
        $schedule->method('nextSwitchAfter')->willReturnCallback(static function (int $menuId, string $at) use ($live) {
            foreach (array_keys($live) as $from) {
                if ($from > $at) {
                    return $from;
                }
            }

            return null;
        });

        return new MenuCourse($schedule);
    }
}
