<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\MenuMap;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenBlockInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenColumnInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenSubmenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenTabInterface;
use PHPUnit\Framework\TestCase;

class MenuMapTest extends TestCase
{
    public function testEachLinkSaysUnderWhichItemAndHeadingItStands(): void
    {
        $columns = [$this->column([
            $this->block('cats', 'styles', 'By style', ['totes']),
            $this->block('links', 'more', '', ['care']),
            $this->block('products', 'cards', '', [], 'all'),
            $this->block('banner', 'autumn', 'The Autumn Edit'),
        ])];
        $tab = $this->createStub(WrittenTabInterface::class);
        $tab->method('getKey')->willReturn('wallets');
        $tab->method('getColumns')->willReturn($columns);
        $panel = $this->createStub(WrittenSubmenuInterface::class);
        $panel->method('getTabs')->willReturn([$tab]);
        $deeper = $this->createStub(WrittenSubmenuInterface::class);
        $deeper->method('getEntries')->willReturn([$this->entry('wool', 'Wool')]);
        $dropdown = $this->createStub(WrittenSubmenuInterface::class);
        $dropdown->method('getEntries')->willReturn([$this->entry('scarves', 'Scarves', $deeper)]);
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getEntries')->willReturn([
            $this->entry('7', 'Bags', $panel), $this->entry('acc', 'Accessories', $dropdown),
        ]);
        $links = [];
        $keys = ['7', 'wallets', 'styles', 'totes', 'care', 'cards:p9', 'all', 'autumn'];
        foreach (['7' => $keys, 'acc' => ['scarves', 'wool']] as $top => $under) {
            foreach ($under as $link) {
                $links[] = [
                    'top' => (string)$top, 'link' => $link, 'title' => $link,
                    'barTitle' => $top === 'acc' ? 'Accessories' : 'Bags', 'where' => '',
                ];
            }
        }
        $anchors = $this->createStub(ClickLinksInterface::class);
        $anchors->method('of')->willReturn($links);
        $places = [];
        foreach ((new MenuMap($anchors))->of($menu) as $link) {
            $places[$link['link']] = [$link['path'], $link['place']];
        }
        self::assertSame([
            '7' => [[], 'bar'],
            'wallets' => [['Bags'], 'tab'],
            'styles' => [['Bags', 'By style'], ''],
            'totes' => [['Bags', 'By style'], ''],
            'care' => [['Bags'], 'links'],
            'cards:p9' => [['Bags'], 'products'],
            'all' => [['Bags'], 'products'],
            'autumn' => [['Bags'], 'banner'],
            'scarves' => [['Accessories'], ''],
            'wool' => [['Accessories', 'Scarves'], ''],
        ], $places);
    }

    private function entry(string $key, string $title, ?WrittenSubmenuInterface $submenu = null): WrittenEntryInterface
    {
        $entry = $this->createStub(WrittenEntryInterface::class);
        $entry->method('getKey')->willReturn($key);
        $entry->method('getTitle')->willReturn($title);
        $entry->method('getSubmenu')->willReturn($submenu);

        return $entry;
    }

    /**
     * @param list<WrittenBlockInterface> $blocks
     */
    private function column(array $blocks): WrittenColumnInterface
    {
        $column = $this->createStub(WrittenColumnInterface::class);
        $column->method('getBlocks')->willReturn($blocks);

        return $column;
    }

    /**
     * @param list<string> $entries
     */
    private function block(
        string $kind,
        string $key,
        string $title,
        array $entries = [],
        ?string $all = null
    ): WrittenBlockInterface {
        $block = $this->createStub(WrittenBlockInterface::class);
        $block->method('getKind')->willReturn($kind);
        $block->method('getKey')->willReturn($key);
        $block->method('getTitle')->willReturn($title);
        $block->method('getEntries')->willReturn(
            array_map(fn (string $entry): WrittenEntryInterface => $this->entry($entry, $entry), $entries)
        );
        $block->method('getAll')->willReturn($all === null ? null : $this->entry($all, $all));

        return $block;
    }
}
