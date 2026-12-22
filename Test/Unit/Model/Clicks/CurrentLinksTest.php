<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\CurrentLinks;
use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\MenuMap;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\GuestMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use PHPUnit\Framework\TestCase;

class CurrentLinksTest extends TestCase
{
    public function testTheLinksAreThoseOfTheStoreViewsThatShowTheMenuAsWritten(): void
    {
        $links = $this->links(['de' => true, 'en' => true, 'old' => false]);
        self::assertSame([1, 2], array_keys($links['reads']));
        self::assertSame(['both', 'de', 'en'], array_column($links['links'], 'link'));
        self::assertSame('Both in de', $links['links'][0]['title'], 'The first store view names what they share.');
    }

    public function testAMenuThatNoStoreViewShowsAnyMoreKeepsTheNamesOfItsLastLinks(): void
    {
        $links = $this->links(['old' => false]);
        self::assertSame([], $links['reads']);
        self::assertSame(['both', 'old'], array_column($links['links'], 'link'));
    }

    /**
     * Read the links of store views that hold a link of their own each beside a common one
     *
     * @param array<string, bool> $stores The own link of each store view => whether the menu is live there as written
     * @return array{reads: array<int, array<string, mixed>>, links: list<array{link: string, title: string, ...}>}
     */
    private function links(array $stores): array
    {
        $menus = $layouts = $ids = [];
        foreach ($stores as $own => $live) {
            $ids[] = $id = count($ids) + 1;
            $head = $this->createStub(WrittenHeadInterface::class);
            $head->method('getRevision')->willReturn($live ? 'scheduled' : 'older');
            $written = $this->createStub(WrittenMenuInterface::class);
            $written->method('getHead')->willReturn($head);
            $menus[] = [7, $id, $written];
            $layouts[] = [$written, [
                ['top' => 'bar', 'link' => 'both', 'title' => 'Both in ' . $own],
                ['top' => 'bar', 'link' => $own, 'title' => $own],
            ]];
        }
        $lookup = $this->createStub(WrittenMenuLookupInterface::class);
        $lookup->method('writtenMenuOf')->willReturnMap($menus);
        $head = $this->createStub(WrittenHeadInterface::class);
        $head->method('getRevision')->willReturn('scheduled');
        $wanted = $this->createStub(WrittenMenuInterface::class);
        $wanted->method('getHead')->willReturn($head);
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn(5);
        $guests = $this->createStub(GuestMenu::class);
        $guests->method('at')->willReturn([
            'menu' => $wanted, 'version' => $version, 'guest' => $wanted, 'day' => '2026-03-29',
        ]);
        $winner = $this->createStub(ClickVersionInterface::class);
        $winner->method('current')->willReturn(5);
        $map = $this->createStub(MenuMap::class);
        $map->method('of')->willReturnMap($layouts);
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(7);

        return (new CurrentLinks($lookup, $guests, new HeaderState(), $winner, $map))
            ->of($menu, $ids, new \DateTimeImmutable('2026-03-29 09:00:00 UTC'));
    }
}
