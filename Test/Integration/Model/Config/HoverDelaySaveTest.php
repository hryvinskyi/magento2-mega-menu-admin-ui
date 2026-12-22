<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Config;

use Magento\Config\Model\Config;
use Magento\Config\Model\Config\Factory as ConfigFactory;
use Magento\Framework\App\ResourceConnection;
use Magento\Framework\Exception\LocalizedException;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

/**
 * The hover delay saved the way Stores › Configuration saves it: the field's own rule runs on the server, whatever the
 * browser let through
 */
#[AppArea('adminhtml')]
#[DbIsolation(true)]
class HoverDelaySaveTest extends TestCase
{
    private const PATH = 'hryvinskyi_mega_menu/loading/hover_delay';

    public function testADelayThatIsNotAWholeNumberOfMillisecondsIsRefusedAndTheStoredValueStays(): void
    {
        $this->save('200');

        try {
            $this->save('0.15s');
            self::fail('The delay was accepted.');
        } catch (LocalizedException $e) {
            self::assertSame('Hover Opens After: Enter a whole number of milliseconds from 0 to 1000.', $e->getMessage());
        }

        self::assertSame('200', $this->stored());
    }

    /**
     * Save the hover delay at the default scope
     *
     * @param string $value
     * @return void
     */
    private function save(string $value): void
    {
        $factory = Bootstrap::getObjectManager()->get(ConfigFactory::class);
        self::assertInstanceOf(ConfigFactory::class, $factory);
        $config = $factory->create([
            'data' => [
                'section' => 'hryvinskyi_mega_menu',
                'website' => null,
                'store' => null,
                'groups' => ['loading' => ['fields' => ['hover_delay' => ['value' => $value]]]],
            ],
        ]);
        self::assertInstanceOf(Config::class, $config);
        $config->save();
    }

    /**
     * The value stored at the default scope
     *
     * @return string|null
     */
    private function stored(): ?string
    {
        $resource = Bootstrap::getObjectManager()->get(ResourceConnection::class);
        self::assertInstanceOf(ResourceConnection::class, $resource);
        $connection = $resource->getConnection();
        $values = $connection->fetchCol(
            $connection->select()
                ->from($resource->getTableName('core_config_data'), ['value'])
                ->where('path = ?', self::PATH)
                ->where('scope = ?', 'default')
                ->where('scope_id = ?', 0)
        );

        $value = $values[0] ?? null;

        return is_string($value) ? $value : null;
    }
}
