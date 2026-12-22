<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Days are counted on the calendar of the shop, not in hours
 */
class ShopDaysTest extends TestCase
{
    /**
     * @return array<string, array{string, int}>
     */
    public static function instants(): array
    {
        return [
            'two hours away, over the shop\'s midnight' => ['2026-10-23 23:00:00', 1],
            'over a night the clocks go back in, which makes a day of 25 hours' => ['2026-10-25 23:00:00', 3],
            'earlier the same day' => ['2026-10-23 06:00:00', 0],
            'less than a day ago, the day before' => ['2026-10-22 21:30:00', -1],
        ];
    }

    #[DataProvider('instants')]
    public function testDaysAreCountedOnTheShopsCalendar(string $instant, int $days): void
    {
        $clocks = new ZonedClocks('2026-10-23 21:00:00', [0 => 'Europe/Berlin']);

        self::assertSame($days, (new ShopDays(new ShopTime($clocks, $clocks)))->until($instant));
    }
}
