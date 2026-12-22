<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Config\ChoiceRule;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\Source\CheckExternal;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\Source\KeepMonths;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\Source\Look;
use Magento\Config\Model\Config\Source\Yesno;
use Magento\Framework\Exception\ValidatorException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ChoiceRuleTest extends TestCase
{
    /** @return array<string,array{class-string,list<string>}> */
    public static function choices(): array
    {
        return [
            'address switch' => [CheckExternal::class, ['1', '0']],
            'retention' => [KeepMonths::class, ['13', '25', '0']],
            'generation' => [Look::class, ['nightly', 'asked', 'never']],
            'integer options from the platform' => [Yesno::class, ['1', '0']],
        ];
    }

    /**
     * @param class-string<CheckExternal|KeepMonths|Look|Yesno> $source
     * @param list<string> $codes
     */
    #[DataProvider('choices')]
    public function testTheFormOffersAndAcceptsOnlyTheEngineCodes(string $source, array $codes): void
    {
        $rule = new ChoiceRule();
        $options = (new $source())->toOptionArray();
        self::assertCount(count($codes), $options);
        foreach ($codes as $code) {
            self::assertSame($code, $rule->parse($code, $options));
        }
    }

    /** @return list<array{mixed}> */
    public static function invalid(): array
    {
        return [['01'], [''], [['1']]];
    }

    #[DataProvider('invalid')]
    public function testANonChoiceCannotEnableASwitch(mixed $value): void
    {
        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessage('Choose one of the listed options.');
        (new ChoiceRule())->parse($value, (new Yesno())->toOptionArray());
    }
}
