<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Config\Source;

use Hryvinskyi\MegaMenuAdminUi\Model\Config\Source\Adapter;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdapterInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdaptersInterface;
use PHPUnit\Framework\TestCase;

/**
 * The scripts that can open and close a menu: "what the theme uses" first, then every adapter a module registered
 */
class AdapterTest extends TestCase
{
    public function testWhatTheThemeUsesComesFirstAndEveryRegisteredAdapterFollowsByItsCodeAndLabel(): void
    {
        $registry = $this->createStub(ScriptAdaptersInterface::class);
        $registry->method('all')->willReturn([
            $this->adapter('first', 'First adapter'),
            $this->adapter('second', 'Second adapter'),
        ]);

        $offered = [];
        foreach ((new Adapter($registry))->toOptionArray() as $option) {
            $offered[$option['value']] = (string) $option['label'];
        }

        self::assertSame(
            [
                'auto' => 'What the theme uses (detected)',
                'first' => 'First adapter',
                'second' => 'Second adapter',
            ],
            $offered
        );
    }

    private function adapter(string $code, string $label): ScriptAdapterInterface
    {
        $adapter = $this->createStub(ScriptAdapterInterface::class);
        $adapter->method('getCode')->willReturn($code);
        $adapter->method('getLabel')->willReturn($label);

        return $adapter;
    }
}
