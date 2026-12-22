<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\GuestMenu;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * A menu due later is read as on that day of the store view, whose calendar its rules about dates are read in
 */
class GuestMenuTest extends TestCase
{
    public function testTheVisitIsOnTheDayTheStoreViewHasAtThatInstant(): void
    {
        $scheduled = $this->createStub(ScheduledMenuInterface::class);
        $scheduled->method('at')->willReturn([
            'version' => $this->createStub(VersionInterface::class),
            'menu' => $this->createStub(WrittenMenuInterface::class),
        ]);
        $visits = $this->createMock(VisitFactoryInterface::class);
        $visits->expects(self::once())->method('forPage')
            ->with(3, 0, 'home', null, null, '2026-03-30')
            ->willReturn($this->createStub(VisitInterface::class));
        $clocks = new ZonedClocks('2026-03-28 00:00:00', [3 => 'Europe/Warsaw']);
        $read = (new GuestMenu(
            $scheduled,
            $clocks,
            $clocks,
            $visits,
            $this->createStub(MenuForVisitInterface::class)
        ))->at($this->createStub(MenuInterface::class), 3, '2026-03-29 22:00:00');

        self::assertSame('2026-03-30', $read['day'] ?? null);
    }
}
