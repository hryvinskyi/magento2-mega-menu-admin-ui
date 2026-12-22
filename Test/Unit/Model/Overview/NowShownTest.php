<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\CatalogueShare;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\NowShown;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use PHPUnit\Framework\TestCase;

/**
 * What a visitor of each store view is given now, and for how long
 */
class NowShownTest extends TestCase
{
    public function testACampaignIsShownUntilSomethingElseTakesOver(): void
    {
        $campaign = ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-09 00:00:00');
        $shown = $this->shown($campaign, 5, [
            ['version' => ScheduleFixture::campaign(6, '', ''), 'at' => '2026-12-01 00:00:00', 'returns' => false],
        ]);

        self::assertSame('Campaign 5', $shown['name']);
        self::assertSame('2026-11-27 00:00:00', $shown['since']['at'] ?? null);
        self::assertSame(
            '2026-12-01 00:00:00',
            $shown['until']['at'] ?? null,
            'A campaign another one takes over from ends for a visitor before its own last day.'
        );
        self::assertTrue($shown['current']);
    }

    public function testAHeaderStillWrittenForAnotherVersionIsNotCurrent(): void
    {
        $shown = $this->shown(ScheduleFixture::regular(14, 14, '2026-11-03 00:00:00'), 13, []);

        self::assertSame(
            ['2026-11-03 00:00:00', null, false],
            [$shown['since']['at'] ?? null, $shown['until'], $shown['current']]
        );
        self::assertSame([1, 3, 'https://shop.test/preview'], [$shown['items'], $shown['links'], $shown['preview']]);
    }

    /**
     * @param VersionInterface $live
     * @param int $written The version the header was written from
     * @param list<array{version: VersionInterface, at: string, returns: bool}> $steps
     * @return array{name: string, since: array{at: string}|null, until: array{at: string}|null, current: bool,
     *     items: int, links: int, preview: string|null}
     */
    private function shown(VersionInterface $live, int $written, array $steps): array
    {
        $head = $this->createConfiguredStub(WrittenHeadInterface::class, ['getRevision' => 'r']);
        $menu = $this->createConfiguredStub(WrittenMenuInterface::class, [
            'getHead' => $head, 'getEntries' => [$this->createStub(WrittenEntryInterface::class)],
        ]);
        $links = $this->createStub(ClickLinksInterface::class);
        $links->method('of')->willReturn([[], [], []]);

        return (new NowShown(
            $this->createConfiguredStub(WrittenMenuLookupInterface::class, ['writtenMenuOf' => $menu]),
            new HeaderState(),
            $this->createConfiguredStub(ClickVersionInterface::class, ['current' => $written]),
            $links,
            new CatalogueShare(),
            new Moments(new PlainDates())
        ))->of(7, ['live' => $live, 'steps' => $steps], [
            'reads' => [2 => ['version' => $live, 'menu' => $menu, 'guest' => $menu, 'day' => '2026-11-18']],
            'preview' => [
                'content' => $this->createStub(DraftContentInterface::class),
                'token' => 'kept',
                'addresses' => [2 => 'https://shop.test/preview'],
            ],
        ])[2];
    }
}
