<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\ScheduleFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LeftOutThings;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LinkedTargetInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\PartNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopDays;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Config\LeftOutLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\SwitchedOffInterface;
use PHPUnit\Framework\TestCase;

/**
 * Links to one thing of the shop are one row, however many there are and wherever they stand
 */
class LeftOutThingsTest extends TestCase
{
    private const NAMES = [1 => 'English', 2 => 'Deutsch', 3 => 'Polski'];
    private const SINCE = '2026-11-17 16:40:00';

    public function testEveryLinkToAThingIsToldInItsRowWithThePlaceItStandsIn(): void
    {
        $care = ['link' => ['k' => 'cms', 'id' => 'care']];
        $tree = new Tree([
            CheckFixture::part('bags', 'item', ['t' => ['*' => 'Bags']], [
                CheckFixture::part('column', 'col', ['t' => ['*' => 'Looking after it']], [
                    CheckFixture::part('list', 'links', [], [CheckFixture::part('one', 'link', $care)]),
                ]),
                CheckFixture::part('two', 'link', $care),
            ]),
            CheckFixture::part('top', 'item', $care + ['t' => ['*' => 'Care']]),
        ]);
        [$row] = $this->things([
            $this->found($tree, 'one', 'cms', 'link'),
            $this->found($tree, 'two', 'cms', 'link'),
            $this->found($tree, 'top', 'cms', 'link'),
        ]);

        self::assertSame(['cms', 'off', 'Care guide'], [$row['kind'], $row['state'], $row['name']]);
        self::assertSame([self::SINCE, 1], [$row['at']['at'] ?? null, $row['ago']]);
        self::assertSame([
            ['item' => 'Bags', 'under' => 'Looking after it'],
            ['item' => 'Bags', 'under' => null],
            ['item' => '', 'under' => null],
        ], $row['places']);
        self::assertSame([[], false, null], [$row['views'], $row['kept'], $row['version']]);
    }

    public function testAThingMissingFromSomeStoreViewsNamesThem(): void
    {
        $tree = new Tree([CheckFixture::part('top', 'item', ['link' => ['k' => 'cat', 'id' => 40]])]);
        [$row] = $this->things([
            $this->found($tree, 'top', 'cat', 'link', 2),
            $this->found($tree, 'top', 'cat', 'link', 3),
        ]);

        self::assertSame(['absent', ['Deutsch', 'Polski'], null], [$row['state'], $row['views'], $row['at']]);
        self::assertCount(1, $row['places'], 'One link is one place in however many store views it is missing.');
    }

    public function testALinkOnlyACampaignHasBelongsToTheCampaign(): void
    {
        $campaign = ScheduleFixture::campaign(5, '2026-11-27 00:00:00', '2026-12-01 00:00:00');
        $live = new Tree([CheckFixture::part('old', 'item', ['link' => ['k' => 'cms', 'id' => 'care']])]);
        $due = new Tree([
            CheckFixture::part('new', 'item', ['link' => ['k' => 'cms', 'id' => 'care']]),
            CheckFixture::part('deal', 'item', ['link' => ['k' => 'cat', 'id' => 40]]),
        ]);
        $rows = $this->things([
            $this->found($live, 'old', 'cms', 'link'),
            $this->found($due, 'new', 'cms', 'link', null, $campaign),
            $this->found($due, 'deal', 'cat', 'link', null, $campaign),
        ], true);

        self::assertSame([null, 5], array_column($rows, 'version'));
        self::assertSame([2, 1], array_map(static fn (array $row): int => count($row['places']), $rows));
        self::assertSame([true, true], array_column($rows, 'kept'));
    }

    /**
     * @param list<array{finding: FindingInterface, tree: Tree, campaign: VersionInterface|null}> $found
     * @param bool $kept Whether the shop leaves such links in its menus
     * @return list<array{kind: string, state: string, name: string, at: array{at: string}|null, ago: int|null,
     *     views: list<string>, kept: bool, version: int|null, places: list<array{item: string, under: string|null}>}>
     */
    private function things(array $found, bool $kept = false): array
    {
        $page = $this->createStub(LinkedTargetInterface::class);
        $page->method('of')->willReturn(['state' => 'off', 'name' => 'Care guide', 'switched' => 'care']);
        $category = $this->createStub(LinkedTargetInterface::class);
        $category->method('of')->willReturn(['state' => 'absent', 'name' => 'Trade', 'switched' => '40']);
        $since = $this->createStub(SwitchedOffInterface::class);
        $since->method('since')->willReturnMap([['cms', 'care', 1, self::SINCE]]);
        $stores = $this->createStub(StoreViews::class);
        $stores->method('all')->willReturn(array_map(
            static fn (string $name): array => ['id' => 0, 'name' => $name, 'theme' => null],
            self::NAMES
        ));
        $days = $this->createStub(ShopDays::class);
        $days->method('until')->willReturn(-1);

        return (new LeftOutThings(
            ['cms' => $page, 'cat' => $category],
            $since,
            $this->createConfiguredStub(LeftOutLinksInterface::class, ['leavesOutUnavailable' => !$kept]),
            $stores,
            new PartNames($stores, $this->createStub(TreeLinksInterface::class)),
            new Moments(new PlainDates()),
            $days
        ))->of($found, [1, 2, 3], 1);
    }

    /**
     * @param Tree $tree
     * @param string $part
     * @param string $kind
     * @param string $place
     * @param int|null $storeId Null for every store view
     * @param VersionInterface|null $campaign
     * @return array{finding: FindingInterface, tree: Tree, campaign: VersionInterface|null}
     */
    private function found(
        Tree $tree,
        string $part,
        string $kind,
        string $place,
        ?int $storeId = null,
        ?VersionInterface $campaign = null
    ): array {
        return [
            'finding' => (new CheckFixture())->create(
                'switched_off',
                FindingTone::Warn,
                $part,
                $storeId,
                ['kind' => $kind, 'place' => $place]
            ),
            'tree' => $tree,
            'campaign' => $campaign,
        ];
    }
}
