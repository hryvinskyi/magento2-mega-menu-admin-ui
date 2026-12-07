<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Config\HoverDelayRule;
use Magento\Framework\Exception\ValidatorException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The wait before a hovered menu item opens is a whole number of milliseconds from 0 to 1000
 */
class HoverDelayRuleTest extends TestCase
{
    /**
     * @return array<string, array{string, int}>
     */
    public static function accepted(): array
    {
        return [
            'none at all, the lowest delay' => ['0', 0],
            'a whole second, the highest delay' => ['1000', 1000],
            'surrounding whitespace is dropped' => [' 150 ', 150],
        ];
    }

    #[DataProvider('accepted')]
    public function testAWholeNumberOfMillisecondsFromZeroToAThousandIsAccepted(string $submitted, int $delay): void
    {
        self::assertSame($delay, (new HoverDelayRule())->parse($submitted));
    }

    /**
     * @return array<string, array{string}>
     */
    public static function refused(): array
    {
        return [
            'a negative number' => ['-1'],
            'one over the highest delay' => ['1001'],
            'a number with a unit' => ['0.15s'],
            'a number that is not whole' => ['15.5'],
            'nothing' => [''],
        ];
    }

    #[DataProvider('refused')]
    public function testAnythingElseIsRefusedWithTheMessageTheFieldShows(string $submitted): void
    {
        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessage('Enter a whole number of milliseconds from 0 to 1000.');

        (new HoverDelayRule())->parse($submitted);
    }
}
