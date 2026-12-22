<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Config\CheckTimeRule;
use Magento\Framework\Exception\ValidatorException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class CheckTimeRuleTest extends TestCase
{
    public function testBothEndsOfTheDayCanBeSaved(): void
    {
        $rule = new CheckTimeRule();
        self::assertSame('00:00', $rule->parse('00:00'));
        self::assertSame('23:59', $rule->parse('23:59'));
    }

    /** @return list<array{mixed}> */
    public static function invalid(): array
    {
        return [['24:00'], ['03:60'], ['3:10'], ['03:10:00'], [''], ["03:10\n"], [['03:10']]];
    }

    #[DataProvider('invalid')]
    public function testOnlyACompleteHourAndMinuteOnThe24HourClockCanBeSaved(mixed $value): void
    {
        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessage('Enter a time such as 03:10 or 23:30.');
        (new CheckTimeRule())->parse($value);
    }
}
