<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Config;

use Magento\Config\Model\Config;
use Magento\Config\Model\Config\Factory;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

#[AppArea('adminhtml'), DbIsolation(true)]
class MenuSettingsSaveTest extends TestCase
{
    public function testTheAddressChoiceStillControlsTheExistingSwitch(): void
    {
        $this->save('catalog', 'check_external', '0');
        $config = Bootstrap::getObjectManager()->get(ScopeConfigInterface::class);
        self::assertInstanceOf(ScopeConfigInterface::class, $config);
        self::assertFalse($config->isSetFlag('hryvinskyi_mega_menu/checks/addresses'));
    }

    public function testAMalformedStartTimeCannotBeSaved(): void
    {
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('Start At: Enter a time such as 03:10 or 23:30.');
        $this->save('catalog', 'check_external_time', '3 am');
    }

    public function testTheRetentionFieldRejectsAnUnlistedPeriod(): void
    {
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('Keep Daily Totals For: Choose one of the listed options.');
        $this->save('clicks', 'keep_months', '12');
    }

    public function testAWebsiteCannotOverrideTheGenerationSchedule(): void
    {
        $this->expectException(LocalizedException::class);
        $this->expectExceptionMessage('Look for Suggestions: This setting cannot be changed in this scope.');
        $this->save('suggestions', 'look', 'asked', 1);
    }

    private function save(string $group, string $field, string $value, ?int $website = null): void
    {
        $factory = Bootstrap::getObjectManager()->get(Factory::class);
        self::assertInstanceOf(Factory::class, $factory);
        $config = $factory->create(['data' => [
            'section' => 'hryvinskyi_mega_menu',
            'website' => $website,
            'store' => null,
            'groups' => [$group => ['fields' => [$field => ['value' => $value]]]],
        ]]);
        self::assertInstanceOf(Config::class, $config);
        $config->save();
    }
}
