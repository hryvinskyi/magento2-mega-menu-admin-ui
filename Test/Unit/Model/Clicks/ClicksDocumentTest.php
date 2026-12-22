<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClickHistory;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClicksChoice;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ClicksDocument;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\CurrentLinks;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\DrawnMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\LiveDays;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\NumberIdeas;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\ReportPeriod;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\StoreCounting;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\ZonedClocks;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSettingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickSwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use PHPUnit\Framework\TestCase;

class ClicksDocumentTest extends TestCase
{
    public function testCountingIsOffOnlyWhenNoStoreViewOfTheSelectionCounts(): void
    {
        $some = $this->document([1 => false, 2 => true]);
        self::assertSame([false, null, [1]], [$some['off'], $some['offSince'], $some['paused']]);
        $none = $this->document([1 => false, 2 => false]);
        self::assertSame([true, '2026-11-09', []], [$none['off'], $none['offSince'], $none['paused']]);
    }

    public function testAMenuWithNothingCountedStillSaysThatItIsPublished(): void
    {
        self::assertSame([true, null], array_values(array_intersect_key(
            $this->document([1 => true], true),
            ['published' => 1, 'counted' => 1]
        )));
        self::assertFalse($this->document([1 => true])['published']);
    }

    /**
     * Build the document of the menu 7 in every store view of a shop in which nothing was counted
     *
     * @param array<int, bool> $counting Store view => whether it counts clicks
     * @param bool $published
     * @return array<string, mixed>
     */
    private function document(array $counting, bool $published = false): array
    {
        $choice = $this->createStub(ClicksChoice::class);
        $choice->method('of')->willReturn([
            'menu' => $this->createConfiguredStub(MenuInterface::class, ['getId' => 7]),
            'menus' => [['id' => 7, 'name' => 'Main']], 'stores' => array_keys($counting),
        ]);
        $schedule = $this->createStub(ScheduleInterface::class);
        $schedule->method('liveAt')->willReturn($published ? $this->createStub(VersionInterface::class) : null);
        $settings = $this->createStub(ClickSettingsInterface::class);
        $settings->method('enabled')->willReturnCallback(static fn (int $store): bool => $counting[$store]);
        $switch = $this->createStub(ClickSwitchInterface::class);
        $switch->method('offSince')->willReturn(new \DateTimeImmutable('2026-11-09 12:00:00 UTC'));
        $clocks = new ZonedClocks('2026-11-18 10:42:00');
        $period = $this->createStub(ReportPeriod::class);
        $period->method('of')->willReturn(null);

        return (new ClicksDocument(
            $choice,
            $clocks,
            $schedule,
            new StoreCounting($settings, $switch, $clocks),
            $period,
            $this->createStub(ClickHistory::class),
            $this->createStub(LiveDays::class),
            $this->createStub(CurrentLinks::class),
            $this->createStub(DrawnMenu::class),
            $this->createStub(NumberIdeas::class)
        ))->build(null, null);
    }
}
