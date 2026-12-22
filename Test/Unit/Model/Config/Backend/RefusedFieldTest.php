<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Config\Backend;

use Hryvinskyi\MegaMenuAdminUi\Model\Config\Backend\CheckTime;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\Backend\HoverDelay;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\CheckTimeRule;
use Hryvinskyi\MegaMenuAdminUi\Model\Config\HoverDelayRule;
use Magento\Framework\App\Cache\TypeListInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\Config\Value;
use Magento\Framework\Exception\ValidatorException;
use Magento\Framework\Model\Context;
use Magento\Framework\Registry;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A value the server refuses is refused with a sentence that starts with the field's label: the page opens again with
 * the stored values and marks nothing, so only the sentence says which field it is about
 */
class RefusedFieldTest extends TestCase
{
    /**
     * @return array<string, array{class-string<CheckTime|HoverDelay>, string, string, string, string}>
     */
    public static function refusals(): array
    {
        return [
            'a time' => [
                CheckTime::class,
                'Start At',
                'default',
                '3 am',
                'Start At: Enter a time such as 03:10 or 23:30.',
            ],
            'a delay' => [
                HoverDelay::class,
                'Hover Opens After',
                'default',
                '0.15s',
                'Hover Opens After: Enter a whole number of milliseconds from 0 to 1000.',
            ],
            'a scope the field is not set in' => [
                CheckTime::class,
                'Start At',
                'websites',
                '03:10',
                'Start At: This setting cannot be changed in this scope.',
            ],
        ];
    }

    /**
     * @param class-string<CheckTime|HoverDelay> $type
     * @param string $label
     * @param string $scope
     * @param string $value
     * @param string $refusal
     */
    #[DataProvider('refusals')]
    public function testARefusalNamesItsField(
        string $type,
        string $label,
        string $scope,
        string $value,
        string $refusal
    ): void {
        $field = $this->field($type);
        $field->setData([
            'field_config' => ['label' => $label, 'showInDefault' => '1'],
            'scope' => $scope,
            'value' => $value,
        ]);

        $this->expectException(ValidatorException::class);
        $this->expectExceptionMessageMatches('/\A' . preg_quote($refusal, '/') . '\z/');

        $field->beforeSave();
    }

    /**
     * @param class-string<CheckTime|HoverDelay> $type
     * @return Value
     */
    private function field(string $type): Value
    {
        $context = $this->createStub(Context::class);
        $registry = $this->createStub(Registry::class);
        $config = $this->createStub(ScopeConfigInterface::class);
        $caches = $this->createStub(TypeListInterface::class);

        return $type === CheckTime::class
            ? new CheckTime($context, $registry, $config, $caches, new CheckTimeRule())
            : new HoverDelay($context, $registry, $config, $caches, new HoverDelayRule());
    }
}
