/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The place in the menu a path of the engine names: the engine names a fault by where it stands in the document
 * (`kids[1].kids[0].img.file`), and a person knows that place as a part and one of its fields.
 */
import type { Part } from './tree.ts';

/** A part of the menu, and the field of it a path ends in; null when the path ends at the part itself. */
export interface PlaceInTree {
    readonly part: Part;
    readonly field: string | null;
}

const STEP = /^kids\[(\d+)\]$/;
const FIELD = /^[^.[\]]+/;

/** The part a path walks to and the field it ends in; null for a path that names no part the menu has. */
export function placeAt(parts: readonly Part[], path: string): PlaceInTree | null {
    const steps = path.split('.');
    let list = parts;
    let part: Part | null = null;
    let at = 0;
    for (; at < steps.length; at++) {
        const index = STEP.exec(steps[at] ?? '')?.[1];
        if (index === undefined) {
            break;
        }
        part = list[Number(index)] ?? null;
        if (part === null) {
            return null;
        }
        list = part.children;
    }
    if (part === null) {
        return null;
    }

    return { part, field: FIELD.exec(steps[at] ?? '')?.[0] ?? null };
}
