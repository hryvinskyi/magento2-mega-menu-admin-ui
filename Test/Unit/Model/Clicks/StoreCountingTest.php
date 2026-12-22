<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\StoreCounting;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSwitchInterface;
use PHPUnit\Framework\TestCase;

class StoreCountingTest extends TestCase
{
    public function testCountingIsOffSinceTheLastStoreViewStoppedInItsOwnTime(): void
    {
        self::assertSame('2026-11-10', $this->offSince([1 => '2026-11-09 23:30:00', 2 => '2026-11-09 23:45:00']));
    }

    public function testNoDayIsNamedWhenOneStoreViewDoesNotKnowIt(): void
    {
        self::assertNull($this->offSince([1 => '2026-11-09 23:30:00', 2 => null]));
    }

    /**
     * @param array<int, string|null> $stopped Store view => the instant its counting was switched off
     * @return string|null
     */
    private function offSince(array $stopped): ?string
    {
        $switch = $this->createStub(ClickSwitchInterface::class);
        $switch->method('offSince')->willReturnCallback(
            static fn (int $store): ?\DateTimeImmutable => isset($stopped[$store])
                ? new \DateTimeImmutable($stopped[$store], new \DateTimeZone('UTC')) : null
        );
        $clocks = new ZonedClocks('2026-11-18 10:42:00', [1 => 'Europe/Warsaw']);

        return (new StoreCounting($this->createStub(ClickSettingsInterface::class), $switch, $clocks))
            ->offSince(array_keys($stopped));
    }
}
