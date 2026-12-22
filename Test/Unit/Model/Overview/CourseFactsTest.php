<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\CourseFacts;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopDays;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use PHPUnit\Framework\TestCase;

/**
 * What a menu's schedule says to the page
 */
class CourseFactsTest extends TestCase
{
    public function testACampaignLiveNowIsListedBeforeThoseDueAndOneThatComesBackOnce(): void
    {
        $long = ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-20 00:00:00');
        $short = ScheduleFixture::campaign(6, '2026-12-01 00:00:00', '2026-12-03 00:00:00');
        $days = $this->createStub(ShopDays::class);
        $days->method('until')->willReturnMap([['2026-12-01 00:00:00', 3], ['2026-12-03 00:00:00', 5]]);
        $facts = (new CourseFacts(new Moments(new PlainDates()), $days))->of(['live' => $long, 'steps' => [
            ['version' => $short, 'at' => '2026-12-01 00:00:00', 'returns' => false],
            ['version' => $long, 'at' => '2026-12-03 00:00:00', 'returns' => false],
        ]]);

        self::assertSame('2026-11-27 00:00:00', $facts['live']['since']['at'] ?? null);
        self::assertSame([['Campaign 6', 3], ['Campaign 5', 5]], array_map(
            static fn (array $step): array => [$step['name'], $step['days']],
            $facts['course']
        ));
        self::assertSame([
            ['id' => 5, 'name' => 'Campaign 5', 'day' => 'day|2026-11-27 00:00:00', 'days' => 0, 'live' => true],
            ['id' => 6, 'name' => 'Campaign 6', 'day' => 'day|2026-12-01 00:00:00', 'days' => 3, 'live' => false],
        ], $facts['campaigns']);
    }

    public function testARegularVersionIsLiveSinceItsPublication(): void
    {
        $facts = (new CourseFacts(new Moments(new PlainDates()), $this->createStub(ShopDays::class)))
            ->of(['live' => ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00'), 'steps' => []]);

        self::assertSame(
            ['regular', 14, '2026-11-03 00:00:00'],
            [$facts['live']['kind'] ?? null, $facts['live']['number'] ?? null, $facts['live']['since']['at'] ?? null]
        );
        self::assertSame([], $facts['campaigns']);
    }
}
