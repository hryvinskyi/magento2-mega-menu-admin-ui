<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\MenuFactoryFake;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuApi\Api\Data\Storefront\BarTypeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenLinkInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenPictureInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenSubmenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A bar described for a browser to measure: the titles in the type its theme draws them in, and the room they have on
 * the narrowest screen that shows a bar
 */
class BarMeasuresTest extends TestCase
{
    private const STORE = 3;
    private const PLAIN = [
        'id' => 'part', 'key' => 'key', 'title' => 'Bags', 'was' => 'Bags', 'caps' => false, 'size' => 14.0,
        'weight' => 600, 'spacing' => 28, 'suffix' => '', 'extra' => 0, 'badge' => null,
    ];

    /**
     * What an entry of the bar is, whether the bar is in capitals and opens on a click, and how that changes what
     * the browser is given
     *
     * @return array<string, array{array<string, mixed>, bool, bool, array<string, mixed>}>
     */
    public static function entries(): array
    {
        return [
            'as typed' => [[], false, false, []],
            'in the capitals of the menu' => [[], true, false, ['caps' => true, 'size' => 12.5, 'spacing' => 100]],
            'typed as it is in a menu of capitals, at the size of that menu' => [
                ['values' => ['tt' => 'typed']], true, false, ['size' => 12.5, 'spacing' => 25],
            ],
            'with a type and side room of its own' => [
                ['values' => ['tt' => 'caps', 'fs' => 20, 'fw' => 700, 'px' => 9]], false, false,
                ['caps' => true, 'size' => 20.0, 'weight' => 700, 'spacing' => 160, 'extra' => 18],
            ],
            'on a ground of its own, which takes room at both sides' => [
                ['values' => ['bg' => '#ffffff']], false, false, ['extra' => 24],
            ],
            'with a submenu that opens on hover: the button that opens it' => [
                ['opens' => true], false, false, ['extra' => 21],
            ],
            'with a submenu that opens on a click: a mark after the title' => [
                ['opens' => true], false, true, ['suffix' => '▾', 'extra' => 5],
            ],
            'leading out of the shop: its mark after the title' => [
                ['outside' => true], false, false, ['suffix' => '↗', 'extra' => 7],
            ],
            'with a badge, in its own type' => [
                ['badge' => 'New'], true, false,
                ['caps' => true, 'size' => 12.5, 'spacing' => 100, 'extra' => 19,
                    'badge' => ['text' => 'New', 'size' => 10.0, 'weight' => 700, 'spacing' => 40]],
            ],
            'with an icon before the title' => [['icon' => 'star'], false, false, ['extra' => 26]],
            'with a picture before the title' => [['picture' => true], false, false, ['extra' => 30]],
            'with its icon above the title: the title alone sets the width' => [
                ['icon' => 'star', 'above' => true, 'badge' => 'New'], false, false, [],
            ],
        ];
    }

    /**
     * @param array<string, mixed> $entry
     * @param bool $capitals
     * @param bool $click
     * @param array<string, mixed> $changes
     */
    #[DataProvider('entries')]
    public function testAnEntryIsDescribedInTheTypeItIsDrawnIn(
        array $entry,
        bool $capitals,
        bool $click,
        array $changes
    ): void {
        $bar = $this->measures()->of($this->menu([$this->entry('Bags', $entry)], $capitals, $click), self::STORE);

        self::assertEquals([array_replace(self::PLAIN, $changes)], $bar['entries'] ?? null);
    }

    public function testTheRoomIsThatOfTheNarrowestScreenWithABarAndItsOwnEntriesOnly(): void
    {
        $entries = [$this->entry('Bags'), $this->entry('Archive', ['hidden' => ['large']]), $this->entry('Journal')];
        $narrow = $this->measures()->of($this->menu($entries), self::STORE);
        $wide = $this->measures()->of($this->menu($entries, barFrom: ['classic' => 'huge']), self::STORE);

        self::assertSame([1024, 944, 30], [$narrow['viewport'] ?? 0, $narrow['room'] ?? 0, $narrow['gap'] ?? 0]);
        self::assertSame(['Bags', 'Journal'], array_column($narrow['entries'] ?? [], 'title'));
        self::assertSame(
            [1600, 1200],
            [$wide['viewport'] ?? 0, $wide['room'] ?? 0],
            'A bar takes no more than its theme gives it.'
        );
        self::assertSame(['Bags', 'Archive', 'Journal'], array_column($wide['entries'] ?? [], 'title'));
    }

    public function testACampaignsBarCarriesTheTitlesOfTheRegularMenu(): void
    {
        $bar = $this->measures()->of(
            $this->menu([$this->entry('Black Friday', ['key' => 'sale']), $this->entry('Deals', ['key' => 'new'])]),
            self::STORE,
            5,
            ['sale' => 'Sale']
        );

        self::assertSame([self::STORE, 5], [$bar['view'] ?? 0, $bar['campaign'] ?? 0]);
        self::assertSame(['Sale', null], array_column($bar['entries'] ?? [], 'was'));
    }

    /**
     * @return BarMeasures
     */
    private function measures(): BarMeasures
    {
        $type = $this->createConfiguredStub(BarTypeInterface::class, [
            'getFontFamily' => 'Sans', 'getWeight' => 600, 'getSize' => 14.0, 'getCapsSize' => 12.5,
            'getLetterSpacing' => 0.02, 'getCapsLetterSpacing' => 0.08, 'getGap' => 30.0, 'getToggleWidth' => 21.0,
            'getOpenMark' => '▾', 'getOpenMarkGap' => 5.0, 'getOutsideMark' => '↗', 'getOutsideMarkGap' => 7.0,
            'getBadgeBase' => 19.0, 'getBadgeSize' => 10.0, 'getBadgeWeight' => 700, 'getBadgeLetterSpacing' => 0.04,
            'getMaxWidth' => 1280.0, 'getSideRoom' => 80.0,
        ]);
        $family = $this->createConfiguredStub(ThemeFamilyInterface::class, [
            'getCode' => 'classic', 'getBarFrom' => 'large', 'getBarType' => $type,
            'getBreakpoints' => ['small' => 640, 'large' => 1024, 'huge' => 1600],
        ]);
        $families = $this->createStub(ThemeFamiliesInterface::class);
        $families->method('ofStore')->willReturnMap([[self::STORE, $family]]);

        return new BarMeasures($families);
    }

    /**
     * @param list<WrittenEntryInterface> $entries
     * @param bool $capitals
     * @param bool $click
     * @param array<string, string> $barFrom
     * @return WrittenMenuInterface
     */
    private function menu(
        array $entries,
        bool $capitals = false,
        bool $click = false,
        array $barFrom = []
    ): WrittenMenuInterface {
        return $this->createConfiguredStub(WrittenMenuInterface::class, [
            'getEntries' => $entries,
            'getDesign' => (new MenuFactoryFake())->design(
                'left',
                $capitals,
                $barFrom,
                $click ? 'click' : 'hover',
                'none',
                'drill',
                '',
                ''
            ),
        ]);
    }

    /**
     * @param string $title
     * @param array<string, mixed> $of
     * @return WrittenEntryInterface
     */
    private function entry(string $title, array $of = []): WrittenEntryInterface
    {
        $design = $this->createConfiguredStub(WrittenDesignInterface::class, [
            'getValues' => $of['values'] ?? [],
            'getIcon' => $of['icon'] ?? '',
            'getPicture' => isset($of['picture']) ? $this->createStub(WrittenPictureInterface::class) : null,
            'getIconPlace' => isset($of['above'])
                ? WrittenDesignInterface::ICON_ABOVE
                : WrittenDesignInterface::ICON_BEFORE,
        ]);

        return $this->createConfiguredStub(WrittenEntryInterface::class, [
            'getKey' => $of['key'] ?? 'key',
            'getPartId' => 'part',
            'getTitle' => $title,
            'getBadge' => $of['badge'] ?? '',
            'getHidden' => isset($of['hidden']) ? ['classic' => $of['hidden']] : [],
            'getLink' => $this->createConfiguredStub(
                WrittenLinkInterface::class,
                ['isExternal' => isset($of['outside'])]
            ),
            'getSubmenu' => isset($of['opens']) ? $this->createStub(WrittenSubmenuInterface::class) : null,
            'getDesign' => $design,
        ]);
    }
}
