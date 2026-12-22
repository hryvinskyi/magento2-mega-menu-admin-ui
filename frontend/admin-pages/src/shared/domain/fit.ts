/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The bar of a menu against the room its theme leaves for it on the narrowest screen that shows a bar.
 *
 * The server sends the titles with the type the theme draws them in; what they need is measured where the font is.
 * Beside the width a bar has now stands the width it would have with the regular menu's own titles, so a campaign is
 * asked to shorten only what it made longer.
 */
export interface Badge {
    readonly text: string;
    readonly size: number;
    readonly weight: number;
    /** Letter spacing, in hundredths of a pixel. */
    readonly spacing: number;
}
export interface BarEntry {
    /** The part of the menu the entry stands for. */
    readonly id: string;
    /** What its clicks are counted for. */
    readonly key: string;
    readonly title: string;
    /** The title the regular menu has in this place; null for an item the regular menu does not have. */
    readonly was: string | null;
    readonly caps: boolean;
    readonly size: number;
    readonly weight: number;
    /** Letter spacing, in hundredths of a pixel. */
    readonly spacing: number;
    /** The mark drawn after the title in its type: a submenu's, or that of a link out of the shop. */
    readonly suffix: string;
    /** The room its padding, icon, toggle and the ground of its badge take, in pixels. */
    readonly extra: number;
    /** The badge beside the title, in a type of its own. */
    readonly badge: Badge | null;
}
export interface Bar {
    readonly view: number;
    /** The campaign version the bar belongs to; null for the regular menu. */
    readonly campaign: number | null;
    readonly font: string;
    readonly viewport: number;
    readonly room: number;
    readonly gap: number;
    readonly entries: readonly BarEntry[];
}
export interface Fix {
    readonly view: number;
    readonly kind: 'move' | 'title';
    readonly part: string;
    readonly current: string;
    readonly proposed: string;
}
/** The width of a text in the bar's font, in pixels. */
export type TextWidth = (text: string, size: number, weight: number, font: string) => number;
/** What the bars are measured with: the widths, and the fonts that did not arrive, where another font stood in. */
export interface Ruler {
    readonly width: TextWidth;
    readonly missing: ReadonlySet<string>;
}

/** Whether the width of a bar is an estimate, because the font it is drawn in was not here to measure with. */
export const estimated = ({ font }: Bar, { missing }: Ruler) => missing.has(font);

const SPACING = 100;

const spaced = (text: string, spacing: number) => [...text].length * spacing / SPACING;

function widthOf(entry: BarEntry, title: string, font: string, measure: TextWidth) {
    const drawn = (text: string) => (entry.caps ? text.toUpperCase() : text);
    const { badge } = entry;
    return measure(drawn(title) + entry.suffix, entry.size, entry.weight, font) + spaced(drawn(title), entry.spacing)
        + (badge ? measure(drawn(badge.text), badge.size, badge.weight, font) + spaced(drawn(badge.text), badge.spacing) : 0)
        + entry.extra;
}

const total = (widths: readonly number[], gap: number) =>
    widths.reduce((sum, width) => sum + width, 0) + Math.max(0, widths.length - 1) * gap;

export function measured(bar: Bar, measure: TextWidth) {
    const entries = bar.entries.map(entry => {
        const width = widthOf(entry, entry.title, bar.font, measure);
        const usual = entry.was === null ? null : widthOf(entry, entry.was, bar.font, measure);
        return { entry, width, usual, growth: width - (usual ?? 0) };
    });
    const most = entries.reduce<typeof entries[number] | null>(
        (best, one) => (one.growth > (best?.growth ?? 0) ? one : best), null);
    const width = total(entries.map(one => one.width), bar.gap);
    return {
        width,
        usual: total(entries.flatMap(one => (one.usual === null ? [] : [one.usual])), bar.gap),
        grown: most && { title: most.entry.title, was: most.entry.was },
        wraps: Math.round(width) > bar.room,
    };
}

/** The bar as a suggestion would leave it; null when the suggestion is about something else. */
export function changed(bar: Bar, fix: Fix): Bar | null {
    if (fix.view !== bar.view || !bar.entries.some(entry => entry.id === fix.part)) return null;
    const entries = fix.kind === 'move' ? bar.entries.filter(entry => entry.id !== fix.part)
        : bar.entries.map(entry => (entry.id === fix.part ? { ...entry, title: fix.proposed } : entry));
    return { ...bar, entries };
}

/** Whether a suggestion alone would put a wrapped bar back on one line. */
export function answers(bar: Bar, fix: Fix, measure: TextWidth): boolean {
    const after = changed(bar, fix);
    return after !== null && !measured(after, measure).wraps;
}
