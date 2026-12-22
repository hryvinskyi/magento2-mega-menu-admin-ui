<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DayPreview;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DaySpans;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionStoreView;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * What the day panel is told of a day: the version and the bar of each part of it with the hours between them, and
 * for a time nothing was live whether the menu was not published yet or its versions of then are no longer kept
 */
class DayPreviewTest extends TestCase
{
    private const DAY = ['day' => '2026-11-27', 'start' => '2026-11-26 23:00:00', 'end' => '2026-11-27 23:00:00'];
    private const MORNING = '2026-11-27 05:00:00';
    private const EVENING = '2026-11-27 17:00:00';

    public function testEachPartOfADayNamesItsVersionAndItsBarWithTheHoursBetweenThem(): void
    {
        $answer = $this->preview(
            [self::DAY['start'] => [13, ['Bags']], self::MORNING => [14, ['Sale']]],
            [13, 14]
        )->of(7, self::DAY);

        self::assertSame([
            [
                'from' => null, 'until' => '05:00',
                'version' => ['id' => 13, 'kind' => 'regular', 'name' => '', 'number' => 13],
                'bar' => [['title' => 'Bags', 'badge' => '']], 'kept' => true,
            ],
            [
                'from' => '05:00', 'until' => null,
                'version' => ['id' => 14, 'kind' => 'regular', 'name' => '', 'number' => 14],
                'bar' => [['title' => 'Sale', 'badge' => '']], 'kept' => true,
            ],
        ], $answer['spans']);
    }

    public function testPartsThatShowTheSameAreOnePart(): void
    {
        $answer = $this->preview([
            self::DAY['start'] => [13, ['Bags']],
            self::MORNING => [14, ['Sale']],
            self::EVENING => [14, ['Sale']],
        ], [13, 14])->of(7, self::DAY);

        self::assertSame(
            [[null, '05:00', 13], ['05:00', null, 14]],
            array_map(
                static fn (array $span): array => [$span['from'], $span['until'], $span['version']['id'] ?? null],
                $answer['spans']
            )
        );
    }

    public function testADayNothingWasLiveTellsAMenuNotPublishedYetFromOneWhoseVersionsOfThenAreGone(): void
    {
        $menus = ['never published' => [], 'before the first version' => [1, 2], 'older than those kept' => [4, 5]];
        $kept = [];
        foreach ($menus as $case => $numbers) {
            $kept[$case] = $this->preview([self::DAY['start'] => null], $numbers)->of(7, self::DAY)['spans'][0]['kept'];
        }

        self::assertSame(
            ['never published' => true, 'before the first version' => true, 'older than those kept' => false],
            $kept
        );
    }

    /**
     * The preview over a day cut at the instants given, each with the published version live from it and its bar
     *
     * @param non-empty-array<string, array{int, list<string>}|null> $live
     * @param list<int> $numbers The numbers of the published versions still kept
     * @return DayPreview
     */
    private function preview(array $live, array $numbers): DayPreview
    {
        $instants = array_keys($live);
        $spans = $this->createStub(DaySpans::class);
        $spans->method('of')->willReturn(array_map(
            static fn (string $at, int $index): array => [
                'at' => $at,
                'from' => $index === 0 ? null : $at,
                'until' => $instants[$index + 1] ?? null,
            ],
            $instants,
            array_keys($instants)
        ));
        $schedule = $this->createStub(ScheduledMenuInterface::class);
        $schedule->method('at')->willReturnCallback(
            fn (mixed $menu, int $storeId, string $at): ?array => isset($live[$at]) ? [
                'version' => $this->regular($live[$at][0]),
                'menu' => $this->written($live[$at][1]),
            ] : null
        );
        $storefront = $this->createStub(MenuForVisitInterface::class);
        $storefront->method('prepare')->willReturnArgument(0);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('listOf')->willReturn(array_map($this->regular(...), $numbers));
        $moments = $this->createStub(Moments::class);
        $moments->method('ofMaybe')->willReturnCallback(
            static fn (?string $at): ?array => $at === null
                ? null
                : ['at' => $at, 'date' => '', 'day' => '', 'time' => substr($at, 11, 5)]
        );
        $stores = $this->createStub(VersionStoreView::class);
        $stores->method('of')->willReturn(['storeId' => 1, 'selectedStore' => null]);

        return new DayPreview(
            $this->createStub(MenuRepositoryInterface::class),
            $stores,
            $spans,
            $schedule,
            $versions,
            $moments,
            $this->createStub(VisitFactoryInterface::class),
            $storefront,
            'cms_index_index'
        );
    }

    /**
     * A published version whose id is its number
     *
     * @param int $number
     * @return VersionInterface
     */
    private function regular(int $number): VersionInterface
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn($number);
        $version->method('getNumber')->willReturn($number);
        $version->method('getKind')->willReturn(VersionInterface::KIND_REGULAR);

        return $version;
    }

    /**
     * A written menu whose bar holds the titles given
     *
     * @param list<string> $titles
     * @return WrittenMenuInterface
     */
    private function written(array $titles): WrittenMenuInterface
    {
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getEntries')->willReturn(array_map(function (string $title): WrittenEntryInterface {
            $entry = $this->createStub(WrittenEntryInterface::class);
            $entry->method('getTitle')->willReturn($title);

            return $entry;
        }, $titles));

        return $menu;
    }
}
