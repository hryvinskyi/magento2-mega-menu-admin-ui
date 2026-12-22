<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuApi\Api\Click\ClickLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenBlockInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenColumnInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;

/**
 * Where each link of a written menu stands: the names above it, from the item of the bar down to its heading
 *
 * The place of a link is one of the words of the page, for a link whose surroundings have no name of their own:
 * `bar` for a bar item itself, `tab`, `banner`, `products` or `links`. It is empty where the path says it all.
 *
 * @phpstan-type Position array{path: list<string>, place: string}
 * @phpstan-type Anchor array{
 *     top: string,
 *     link: string,
 *     title: string,
 *     barTitle: string,
 *     path: list<string>,
 *     place: string
 * }
 */
class MenuMap
{
    private const UNNAMED = 'links';

    /** The word for what stands under no heading, for each kind of block that has one of its own */
    private const WORDS = ['banner' => 'banner', 'products' => 'products'];

    /**
     * @param ClickLinksInterface $links
     */
    public function __construct(private readonly ClickLinksInterface $links)
    {
    }

    /**
     * Say where each link stands
     *
     * @param WrittenMenuInterface $menu
     * @return list<Anchor>
     */
    public function of(WrittenMenuInterface $menu): array
    {
        $positions = $links = [];
        foreach ($menu->getEntries() as $entry) {
            $top = $entry->getKey();
            $positions[$top] = [$top => ['path' => [], 'place' => 'bar']]
                + $this->positions($entry, [$entry->getTitle()]);
        }
        foreach ($this->links->of($menu) as $link) {
            $key = $link['link'];
            $parent = preg_replace('/:p[0-9]+$/D', '', $key) ?? $key;
            $under = $positions[$link['top']] ?? [];
            $links[] = [
                'top' => $link['top'], 'link' => $key, 'title' => $link['title'], 'barTitle' => $link['barTitle'],
            ] + ($under[$key] ?? $under[$parent] ?? ['path' => [$link['barTitle']], 'place' => '']);
        }

        return $links;
    }

    /**
     * Locate what stands under an entry
     *
     * @param WrittenEntryInterface $entry
     * @param list<string> $path The titles from the bar down to the entry, its own included
     * @return array<array-key,Position>
     */
    private function positions(WrittenEntryInterface $entry, array $path): array
    {
        $submenu = $entry->getSubmenu();
        if ($submenu === null) {
            return [];
        }
        $positions = $this->columns($submenu->getColumns(), $path);
        foreach ($submenu->getEntries() as $child) {
            $positions += [$child->getKey() => ['path' => $path, 'place' => '']]
                + $this->positions($child, [...$path, $child->getTitle()]);
        }
        foreach ($submenu->getTabs() as $tab) {
            $positions += [$tab->getKey() => ['path' => $path, 'place' => 'tab']]
                + $this->columns($tab->getColumns(), $path);
        }

        return $positions;
    }

    /**
     * Locate the links of the blocks in some columns
     *
     * @param list<WrittenColumnInterface> $columns
     * @param list<string> $path
     * @return array<array-key,Position>
     */
    private function columns(array $columns, array $path): array
    {
        $positions = [];
        foreach ($columns as $column) {
            foreach ($column->getBlocks() as $block) {
                $position = $this->stands($block, $path);
                $positions[$block->getKey()] = $position;
                foreach ($block->getEntries() as $entry) {
                    $positions[$entry->getKey()] = $position;
                }
                $all = $block->getAll();
                if ($all !== null) {
                    $positions[$all->getKey()] = $position;
                }
            }
        }

        return $positions;
    }

    /**
     * Say where the links of a block stand: under its heading, or what they are when it has none
     *
     * A banner's title is the banner's own text and heads nothing.
     *
     * @param WrittenBlockInterface $block
     * @param list<string> $path
     * @return Position
     */
    private function stands(WrittenBlockInterface $block, array $path): array
    {
        $heading = $block->getTitle();
        if ($heading !== '' && $block->getKind() !== 'banner') {
            return ['path' => [...$path, $heading], 'place' => ''];
        }

        return ['path' => $path, 'place' => self::WORDS[$block->getKind()] ?? self::UNNAMED];
    }
}
