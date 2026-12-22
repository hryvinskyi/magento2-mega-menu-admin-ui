<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Storefront\BarTypeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;

/**
 * The bar of a menu in a store view, described for a browser to measure
 *
 * How wide a text is depends on the font, which only a browser has. So nothing here says whether a bar wraps: it
 * gives the room the theme leaves on the narrowest screen that shows a bar, and for every entry the text, the type
 * it is drawn in, and the pixels its icon, marks, padding and button take beside the text.
 *
 * @phpstan-type BadgeShape array{text: string, size: float, weight: int, spacing: int}
 * @phpstan-type EntryShape array{
 *     id: string,
 *     key: string,
 *     title: string,
 *     was: string|null,
 *     caps: bool,
 *     size: float,
 *     weight: int,
 *     spacing: int,
 *     suffix: string,
 *     extra: int,
 *     badge: BadgeShape|null
 * }
 * @phpstan-type BarShape array{
 *     view: int,
 *     campaign: int|null,
 *     font: string,
 *     viewport: int,
 *     room: int,
 *     gap: int,
 *     entries: list<EntryShape>
 * }
 */
class BarMeasures
{
    /** Letter spacing travels in hundredths of a pixel, so it stays a whole number */
    private const HUNDREDTHS = 100;
    private const ICON = 18;
    private const PICTURE = 22;
    private const ICON_GAP = 8;

    /** The room a ground of its own puts at each side of a title */
    private const GROUND_PADDING = 12;

    /**
     * @param ThemeFamiliesInterface $families
     */
    public function __construct(private readonly ThemeFamiliesInterface $families)
    {
    }

    /**
     * Describe a bar on the narrowest screen on which its theme shows one
     *
     * @param WrittenMenuInterface $menu The menu as a visitor is given it
     * @param int $storeId
     * @param int|null $campaign The campaign the bar belongs to; null for the regular menu
     * @param array<string,string>|null $usual Entry key → the title the regular menu has in its place; null when
     *     the bar is the regular menu's own
     * @return BarShape|null Null for a store view whose theme has no known bar
     */
    public function of(WrittenMenuInterface $menu, int $storeId, ?int $campaign = null, ?array $usual = null): ?array
    {
        $family = $this->families->ofStore($storeId);
        if ($family === null) {
            return null;
        }
        $design = $menu->getDesign();
        $breakpoints = $family->getBreakpoints();
        $chosen = $design->getBarFrom($family->getCode());
        $screen = isset($breakpoints[$chosen]) ? $chosen : $family->getBarFrom();
        $viewport = $breakpoints[$screen] ?? 0;
        if ($viewport <= 0) {
            return null;
        }
        $type = $family->getBarType();
        $entries = [];
        foreach ($menu->getEntries() as $entry) {
            if (!in_array($screen, $entry->getHidden()[$family->getCode()] ?? [], true)) {
                $was = $usual === null ? $entry->getTitle() : $usual[$entry->getKey()] ?? null;
                $entries[] = $this->entry($entry, $was, $design, $type);
            }
        }

        return [
            'view' => $storeId,
            'campaign' => $campaign,
            'font' => $type->getFontFamily(),
            'viewport' => $viewport,
            'room' => (int)round(min($viewport, $type->getMaxWidth()) - $type->getSideRoom()),
            'gap' => (int)round($type->getGap()),
            'entries' => $entries,
        ];
    }

    /**
     * One entry of the bar
     *
     * With its icon above the title an entry is as wide as the title: the badge and the mark stand beside the icon.
     *
     * @param WrittenEntryInterface $entry
     * @param string|null $was
     * @param MenuDesignInterface $design
     * @param BarTypeInterface $type
     * @return EntryShape
     */
    private function entry(
        WrittenEntryInterface $entry,
        ?string $was,
        MenuDesignInterface $design,
        BarTypeInterface $type
    ): array {
        $style = $entry->getDesign()?->getValues() ?? [];
        $case = $style['tt'] ?? '';
        $caps = $case === 'caps' || ($case !== 'typed' && $design->isUppercase());
        $size = $this->pixels($style, 'fs') ?? ($design->isUppercase() ? $type->getCapsSize() : $type->getSize());
        $spacing = $size * ($caps ? $type->getCapsLetterSpacing() : $type->getLetterSpacing());
        $clicked = $design->getTrigger() === MenuDesignInterface::TRIGGER_CLICK;
        $opens = $entry->getSubmenu() !== null;
        [$icon, $above] = $this->icon($entry->getDesign());
        [$mark, $markGap] = $above ? ['', 0.0] : $this->mark($entry, $opens && $clicked, $type);
        $badge = $above ? '' : $entry->getBadge();
        $grounded = ($style['bg'] ?? '') !== '' || ($style['bgh'] ?? '') !== '';
        $padding = $this->pixels($style, 'px') ?? ($grounded ? self::GROUND_PADDING : 0);

        return [
            'id' => $entry->getPartId(),
            'key' => $entry->getKey(),
            'title' => $entry->getTitle(),
            'was' => $was,
            'caps' => $caps,
            'size' => (float)$size,
            'weight' => (int)($this->pixels($style, 'fw') ?? $type->getWeight()),
            'spacing' => (int)round($spacing * self::HUNDREDTHS),
            'suffix' => $mark,
            'extra' => (int)round(
                $icon + $markGap + mb_strlen($mark) * $spacing
                + ($badge === '' ? 0 : $type->getBadgeBase())
                + ($opens && !$clicked ? $type->getToggleWidth() : 0)
                + 2 * $padding
            ),
            'badge' => $badge === '' ? null : [
                'text' => $badge,
                'size' => $type->getBadgeSize(),
                'weight' => $type->getBadgeWeight(),
                'spacing' => (int)round($type->getBadgeSize() * $type->getBadgeLetterSpacing() * self::HUNDREDTHS),
            ],
        ];
    }

    /**
     * The mark drawn after the title in its own type, and the room before the mark
     *
     * @param WrittenEntryInterface $entry
     * @param bool $opened Whether a click on the title opens a submenu, which has a mark of its own
     * @param BarTypeInterface $type
     * @return array{string, float}
     */
    private function mark(WrittenEntryInterface $entry, bool $opened, BarTypeInterface $type): array
    {
        if ($opened) {
            return $type->getOpenMark() === '' ? ['', 0.0] : [$type->getOpenMark(), $type->getOpenMarkGap()];
        }

        return $entry->getLink()?->isExternal() && $type->getOutsideMark() !== ''
            ? [$type->getOutsideMark(), $type->getOutsideMarkGap()]
            : ['', 0.0];
    }

    /**
     * The room an icon or a picture takes beside the title, and whether it stands above it instead
     *
     * @param WrittenDesignInterface|null $design
     * @return array{int, bool}
     */
    private function icon(?WrittenDesignInterface $design): array
    {
        $width = $design?->getPicture() !== null ? self::PICTURE : ($design?->getIcon() ? self::ICON : 0);
        $above = $width > 0 && $design->getIconPlace() === WrittenDesignInterface::ICON_ABOVE;

        return [$width === 0 || $above ? 0 : $width + self::ICON_GAP, $above];
    }

    /**
     * A size an entry sets for itself
     *
     * @param array<string,int|bool|string|array<string,int|bool|string>> $style
     * @param string $field
     * @return int|null
     */
    private function pixels(array $style, string $field): ?int
    {
        $value = $style[$field] ?? null;

        return is_int($value) ? $value : null;
    }
}
