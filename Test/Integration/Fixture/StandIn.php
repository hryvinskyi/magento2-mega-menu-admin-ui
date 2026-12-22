<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

use Magento\Framework\ObjectManager\ConfigInterface;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;
use PHPUnit\Framework\Assert;

/**
 * An object that answers a contract while a test runs
 *
 * Only what asks for the contract is given it: whatever asks for the class that implements the contract in the shop
 * still gets that class.
 */
class StandIn
{
    private const NAME = 'HryvinskyiMegaMenuStandIn';

    /**
     * Let the object answer the contract during the work
     *
     * @param class-string $contract
     * @param object $standIn
     * @param callable(): void $work
     * @return void
     */
    public static function during(string $contract, object $standIn, callable $work): void
    {
        $objects = Bootstrap::getObjectManager();
        Assert::assertInstanceOf(ObjectManager::class, $objects);
        $config = $objects->get(ConfigInterface::class);
        Assert::assertInstanceOf(ConfigInterface::class, $config);
        $own = $config->getPreference($contract);
        $objects->configure(['preferences' => [$contract => self::NAME]]);
        $objects->addSharedInstance($standIn, self::NAME);
        try {
            $work();
        } finally {
            $objects->removeSharedInstance(self::NAME);
            $objects->configure(['preferences' => [$contract => $own]]);
        }
    }
}
