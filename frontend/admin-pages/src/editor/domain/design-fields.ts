/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The fields of a part's own design as the form reads them: when a field shows, how a choice of corners reads and is
 * written, how a choice offered in digits is stored, and what an empty size or spacing falls back to in the menu.
 */
import type { FieldDescription, KindDescription, Place } from './kind-descriptions.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';

/** Where a part stands and what the fields beside a field hold: all a field's conditions are read from. */
export interface ShownWhere {
    /** The place the part stands in; null when it is not known, which shows every field whatever its places. */
    readonly place: Place | null;
    /** What the field of that name beside the one asked about holds. */
    readonly valueOf: (name: string) => StoredValue | undefined;
}

/** The text a stored value is offered under among a field's choices; empty for a value no choice is. */
export function choiceText(value: StoredValue | undefined): string {
    return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
}

/** Whether a field is drawn: every entry that names a place or a field beside it holds. */
export function fieldShows(field: FieldDescription, where: ShownWhere): boolean {
    return (field.shownWhen ?? []).every((condition) => {
        const placed = condition.places.length === 0 || where.place === null || condition.places.includes(where.place);
        const beside = condition.field === null || condition.values.includes(choiceText(where.valueOf(condition.field)));

        return placed && beside;
    });
}

/** The value of a field beside a field of the design: the design's own, the part's, or what a new part starts with. */
export function siblingOf(
    kind: KindDescription,
    partValues: StoredObject,
    design: StoredObject
): (name: string) => StoredValue | undefined {
    return (name) => design[name] ?? partValues[name] ?? kind.startingValues[name];
}

/** How the corners of a part read: square, soft, or round. */
export type Corner = 'square' | 'soft' | 'round';

/** The choices of a field as numbers, smallest first. */
const numbersOf = (field: FieldDescription): readonly number[] =>
    field.choices.map((choice) => Number(choice.value)).filter(Number.isFinite).sort((left, right) => left - right);

/** How the stored corners read: none is square, up to the smallest the field offers is soft, anything above is round. */
export function cornerOf(field: FieldDescription, stored: StoredValue | undefined): Corner {
    if (typeof stored !== 'number' || stored <= 0) {
        return 'square';
    }
    const [soft] = numbersOf(field);

    return soft !== undefined && stored > soft ? 'round' : 'soft';
}

/** The value written for corners: the field's smallest for soft, its largest for round, nothing for square. */
export function cornerValue(field: FieldDescription, corner: Corner): number | undefined {
    const offered = numbersOf(field);

    return corner === 'square' ? undefined : (corner === 'soft' ? offered[0] : offered[offered.length - 1]);
}

/** A choice as it is stored: a number when it is offered in digits, its text otherwise. */
export const storedChoice = (text: string): StoredValue => (/^-?\d+(\.\d+)?$/.test(text) ? Number(text) : text);

/** What the menu uses, in pixels, where a design leaves the size or the spacing empty. */
export interface PixelSurface {
    /** Whether the part is an item (the bar's or a dropdown's), the only part the menu sizes and pads on its own. */
    readonly entry: boolean;
    readonly place: Place | null;
    /** Whether the menu sets the bar's titles in capitals. */
    readonly capitals: boolean;
    /** Whether the item has a background of its own, which is what gives it padding. */
    readonly boxed: boolean;
}

const BAR_CAPITALS_SIZE = 12.5;
const ENTRY_SIZE = 14.5;
const BOXED_PADDING = 12;

/** The pixels the menu uses at the paths that do not depend on where the part stands. */
const MENU_PIXELS: Readonly<Record<string, number>> = Object.freeze({
    'h.fs': 10.5,
    'l.fs': 15,
    gap: 30,
    'panel.px': 40,
    'panel.gap': 32,
});

/** The pixels at `path` of a design the menu uses where the design says nothing; 0 where it has none. */
export function inheritedPixels(path: string, surface: PixelSurface): number {
    if (path === 'fs') {
        return surface.entry && surface.place === 'top' && surface.capitals ? BAR_CAPITALS_SIZE : ENTRY_SIZE;
    }
    if (path === 'px') {
        return surface.entry && surface.boxed ? BOXED_PADDING : 0;
    }

    return MENU_PIXELS[path] ?? 0;
}
