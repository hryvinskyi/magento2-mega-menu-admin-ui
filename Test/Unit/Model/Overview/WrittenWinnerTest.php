<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use PHPUnit\Framework\TestCase;

class WrittenWinnerTest extends TestCase
{
    public function testIdenticalContentIsLiveOnlyForTheWrittenWinnerInThisStore(): void
    {
        $head = $this->createStub(WrittenHeadInterface::class);
        $head->method('getRevision')->willReturn('same');
        $head->method('getMenuId')->willReturn(12);
        $head->method('getStoreId')->willReturn(3);
        $winner = $this->createStub(ClickVersionInterface::class);
        $winner->method('current')->willReturnMap([[12, 3, 'same', 9]]);
        $state = new HeaderState();
        self::assertFalse($state->live($winner, $head, $head, 10));
        self::assertTrue($state->live($winner, $head, $head, 9));
    }
}
