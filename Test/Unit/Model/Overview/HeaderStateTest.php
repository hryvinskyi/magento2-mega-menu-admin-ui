<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use PHPUnit\Framework\TestCase;

class HeaderStateTest extends TestCase
{
    public function testARevisionAloneDoesNotProveTheWrittenHeaderIsCurrent(): void
    {
        $state = new HeaderState();
        $scheduled = $this->head();
        self::assertFalse($state->matches(null, $scheduled));
        self::assertTrue($state->matches($this->head(), $scheduled));
        foreach (['getRevision', 'getBarHash', 'getSubmenusHash', 'getStylesHash'] as $stale) {
            self::assertFalse($state->matches($this->head($stale), $scheduled), $stale);
        }
    }

    private function head(string $stale = ''): WrittenHeadInterface
    {
        $head = $this->createStub(WrittenHeadInterface::class);
        foreach (['getRevision', 'getBarHash', 'getSubmenusHash', 'getStylesHash'] as $method) {
            $head->method($method)->willReturn($method === $stale ? 'old' : 'current');
        }

        return $head;
    }

    public function testTheStoreSelectsItsOwnHeaderBeforeAProposedPlacementOrAnUnplacedMenu(): void
    {
        $state = new HeaderState();
        self::assertSame(9, $state->menu(3, null, [3 => 9], [2 => [3], 9 => [3]]));
        self::assertSame(2, $state->menu(3, 2, [3 => 9], [2 => [3], 9 => [3]]));
        self::assertSame(9, $state->menu(3, null, [], [2 => [1], 9 => [3]]));
        self::assertNull($state->menu(3, null, [], [2 => [1]]));
        self::assertSame(2, $state->menu(3, null, [], [2 => []]));
    }
}
