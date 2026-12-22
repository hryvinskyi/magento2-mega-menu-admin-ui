<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ClickSummary;
use PHPUnit\Framework\TestCase;

class ClickSummaryTest extends TestCase
{
    public function testOnlyCompletedLocalDaysCountIncludingRetiredLinksAndSeparateDevices(): void
    {
        $today = new \DateTimeImmutable('2026-03-31 00:05:00 Europe/Warsaw');
        $summary = new ClickSummary();
        $row = ['top' => 'tea', 'link' => 'tea', 'phone' => false, 'storeId' => 3];
        $rows = [
            ['day' => '2026-01-30', 'clicks' => 10] + $row,
            ['day' => '2026-02-28', 'clicks' => 2] + $row,
            ['day' => '2026-03-01', 'clicks' => 4, 'link' => 'retired', 'phone' => true] + $row,
            ['day' => '2026-03-30', 'clicks' => 3] + $row,
            ['day' => '2026-03-30', 'clicks' => 5, 'top' => 'old'] + $row,
        ];
        self::assertSame(['2026-01-30', '2026-03-30'], $summary->range($today));
        self::assertSame(
            ['total' => 12, 'phones' => 4, 'top' => 'Tea', 'hits' => 7, 'previous' => 12],
            $summary->of($today, '2026-01-30', $rows, ['tea' => 'Tea'])
        );
        self::assertNull($summary->of($today, '2026-01-31', array_slice($rows, 1), [])['previous']);
        self::assertSame('old', $summary->of($today, '2026-03-30', array_slice($rows, -1), [])['top']);
    }

    public function testNoClicksHasNoWinningItemOrBaseline(): void
    {
        self::assertSame(
            ['total' => 0, 'phones' => 0, 'top' => null, 'hits' => 0, 'previous' => null],
            (new ClickSummary())->of(new \DateTimeImmutable(), null, [], [])
        );
    }
}
