<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Model\Editing\LinkedThing;
use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\PartNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\UsualTitles;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use PHPUnit\Framework\TestCase;

/**
 * What a bar would say in a campaign's places if the campaign were not there
 */
class UsualTitlesTest extends TestCase
{
    private const STORE = 2;

    public function testEachEntryIsSetAgainstTheTitleTheRegularMenuHasInItsPlace(): void
    {
        $bags = ['link' => ['k' => 'cat', 'id' => 12]];
        $group = CheckFixture::part('all', 'cats', ['root' => ['k' => 'root'], 'depth' => 1]);
        $regular = [
            $this->item('same', 'About'),
            $this->item('sale', 'Sale', ['de' => 'Angebote']),
            $this->item('plain', 'Gifts'),
            CheckFixture::part('bags', 'item', $bags),
            CheckFixture::part('box', 'item', $bags, [$this->item('inside', 'Totes')]),
            $group,
            CheckFixture::part('some', 'cats', ['root' => ['k' => 'cat', 'id' => 5]]),
        ];
        $campaign = [
            CheckFixture::part('same', 'item', ['cond' => ['aggregator' => 'all']] + $this->item('same', 'About')
                ->getValues()->toArray()),
            $this->item('sale', 'Sale', ['de' => 'Black Friday']),
            $this->item('plain', 'Gifts for all'),
            CheckFixture::part('bags', 'item', ['t' => ['*' => 'Bags for less']] + $bags),
            $this->item('inside', 'Totes'),
            $this->item('new', 'Deals'),
            $group,
            CheckFixture::part('some', 'cats', ['root' => ['k' => 'cat', 'id' => 6]]),
        ];
        $guest = $this->createConfiguredStub(WrittenMenuInterface::class, ['getEntries' => [
            $this->entry('same', 'Über uns'), $this->entry('sale', 'Black Friday'),
            $this->entry('plain', 'Gifts for all'),
            $this->entry('bags', 'Bags for less'), $this->entry('inside', 'Totes'), $this->entry('new', 'Deals'),
            $this->entry('all', 'Shoes', 'all-9'), $this->entry('some', 'Belts', 'some-8'),
        ]]);

        self::assertSame([
            'same' => 'Über uns',
            'sale' => 'Angebote',
            'plain' => 'Gifts',
            'bags' => 'Taschen',
            'all-9' => 'Shoes',
        ], $this->titles()->of($guest, new Tree($campaign), new Tree($regular), self::STORE));
    }

    /**
     * @return UsualTitles
     */
    private function titles(): UsualTitles
    {
        $stores = $this->createStub(StoreViews::class);
        $stores->method('codeOf')->willReturnMap([[self::STORE, 'de']]);
        $links = $this->createStub(TreeLinksInterface::class);
        $links->method('inTree')->willReturn([
            new LinkedThing(['k' => 'cat', 'id' => 5], 'Schuhe', null, null),
            new LinkedThing(['k' => 'cat', 'id' => 12], 'Taschen', null, null),
        ]);

        return new UsualTitles(new PartNames($stores, $links));
    }

    /**
     * @param string $id
     * @param string $title
     * @param array<string, string> $own Store view code → a title of its own
     * @return PartInterface
     */
    private function item(string $id, string $title, array $own = []): PartInterface
    {
        return CheckFixture::part($id, 'item', ['t' => ['*' => $title] + $own, 'link' => ['k' => 'none']]);
    }

    /**
     * @param string $part
     * @param string $title
     * @param string|null $key
     * @return WrittenEntryInterface
     */
    private function entry(string $part, string $title, ?string $key = null): WrittenEntryInterface
    {
        return $this->createConfiguredStub(WrittenEntryInterface::class, [
            'getKey' => $key ?? $part, 'getPartId' => $part, 'getTitle' => $title,
        ]);
    }
}
