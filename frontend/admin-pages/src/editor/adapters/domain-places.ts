/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's own readers of what a person edits beside the tree — the Design and the placement — speak of the
 * place of a fault as the stored form writes it (`from.standard`, `storeIds[1]`), since the engine names the same
 * places that way when it refuses a save. A fault in what the server sent is a contract fault, named the way the
 * page's readers name every other one, so the page reports both alike.
 */
import { at, ContractError } from '@hryvinskyi/admin-ui';
import { parseDesign, type MenuDesign } from '../domain/menu-design.ts';
import { parsePlacement, type Placement } from '../domain/placement.ts';

/** The steps of a place in the stored form: each key, and each index with its brackets. */
const STEPS = /\[\d+\]|[^.[\]]+/g;

/** The place `relative`, written as the stored form writes it, below the reader's place `path`. */
const placeBelow = (path: string, relative: string): string => (relative.match(STEPS) ?? []).reduce(
    (place, step) => (step.startsWith('[') ? `${place}${step}` : at(place, step)),
    path
);

/** A Design the server sent; a contract fault at the first value no Design can hold. */
export function readDesign(value: unknown, path: string): MenuDesign {
    const read = parseDesign(value, '');
    if (!read.ok) {
        throw new ContractError(placeBelow(path, read.path), 'a Design');
    }

    return read.design;
}

/** A placement the server sent; a contract fault at the first value no placement can hold. */
export function readPlacement(value: unknown, path: string): Placement {
    const read = parsePlacement(value, '');
    if (!read.ok) {
        throw new ContractError(placeBelow(path, read.path), 'a placement');
    }

    return read.placement;
}
