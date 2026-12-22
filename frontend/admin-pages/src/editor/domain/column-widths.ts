/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { isObject } from './field-values.ts';
import type { InspectorScreens } from './preview-frame.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';
import type { Part } from './tree.ts';

export const GRID_SIZE = 12;
export const PHONE = 'phone';

/** Narrower than this a column holds nothing that can be read. */
const NARROWEST_START = 2;

/** What the columns of a panel leave of its row for one more, and never less than a column can be read at. */
export function widthLeft(columns: readonly Part[]): number {
    const used = columns.reduce((sum, column) => {
        const width = column.values['w'];

        return sum + (typeof width === 'number' ? width : GRID_SIZE);
    }, 0);

    return Math.max(NARROWEST_START, GRID_SIZE - used);
}

const entries = (value: StoredValue | undefined): StoredObject => isObject(value) ? value : {};

export function onScreen(value: StoredValue | undefined, family: string, screen: string): StoredValue | undefined {
    return entries(entries(value)[family])[screen];
}

/** Other families and unrecognised breakpoints travel with the draft. */
export function withScreen(
    value: StoredValue | undefined, family: string, screen: string, next: true | number | undefined
): StoredObject {
    const sets = { ...entries(value) };
    const screens = { ...entries(sets[family]) };
    if (next === undefined) {
        delete screens[screen];
    } else {
        screens[screen] = next;
    }
    if (Object.keys(screens).length === 0) {
        delete sets[family];
    } else {
        sets[family] = screens;
    }

    return sets;
}

export function toggleScreen(value: StoredValue | undefined, family: string, name: string): StoredObject {
    return withScreen(value, family, name, onScreen(value, family, name) === true ? undefined : true);
}

/** A plain column starts with its base span. A family override holds until the next explicit span. */
export function columnWidths(values: StoredObject, screens: InspectorScreens) {
    const base = values['w'];
    let width = typeof base === 'number' ? base : GRID_SIZE;
    for (const { name } of screens.narrower ?? []) {
        const override = onScreen(values['bw'], screens.code, name);
        if (typeof override === 'number') {
            width = override;
        }
    }

    return screens.bars.map(({ name, width: pixels }, index) => {
        const previous = width;
        const own = onScreen(values['bw'], screens.code, name);
        if (typeof own === 'number') {
            width = own;
        }

        return { name, pixels, width, previous, inherits: index > 0 && own === undefined };
    });
}

export function activeBar(screens: InspectorScreens): string {
    return screens.current === PHONE ? screens.bars[0]?.name ?? PHONE : screens.current;
}

export function spanOf(values: StoredObject, screens: InspectorScreens): number {
    return columnWidths(values, screens).find((row) => row.name === activeBar(screens))?.width ?? GRID_SIZE;
}

export function panelGrid(columns: readonly Part[], screens: InspectorScreens) {
    const bar = activeBar(screens);
    const shown = columns.filter((column) => onScreen(column.values['hide'], screens.code, bar) !== true)
        .map((column) => ({ id: column.id, width: spanOf(column.values, screens) }));

    return { bar, shown, hidden: columns.length - shown.length, used: shown.reduce((sum, one) => sum + one.width, 0) };
}

export function usesBaseWidth(widths: StoredValue | undefined, screens: InspectorScreens, name: string): boolean {
    return name === screens.bars[0]?.name && Object.keys(entries(widths)).length === 0;
}
