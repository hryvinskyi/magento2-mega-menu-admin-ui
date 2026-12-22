<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Suggestions;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\ModelPages;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\TestCase;

class ModelPagesTest extends TestCase
{
    public function testOnlyAPageThatIsThereAndMayBeOpenedIsLinked(): void
    {
        $urls = $this->createStub(KeyedAdminUrlInterface::class);
        $urls->method('getUrl')->willReturnCallback(
            static fn (string $route, array $params = []): string => $route . '?' . http_build_query($params)
        );
        $person = $this->createStub(AuthorizationInterface::class);
        $person->method('isAllowed')->willReturnMap([['Sample::set_up', null, true], ['Sample::calls', null, false]]);
        $setUp = ['route' => 'sample/set/up', 'resource' => 'Sample::set_up', 'params' => ['id' => 'models']];
        $calls = ['route' => 'sample/calls/index', 'resource' => 'Sample::calls'];

        self::assertSame(
            [['calls' => null, 'setUp' => 'sample/set/up?id=models'], ['calls' => null, 'setUp' => null]],
            [
                (new ModelPages($urls, $person, ['calls' => $calls, 'setUp' => $setUp]))->addresses(),
                (new ModelPages($urls, $person))->addresses(),
            ]
        );
    }
}
