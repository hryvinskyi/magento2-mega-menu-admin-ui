/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a change to a tree answers: the tree it made, or a refusal.
 *
 * A refusal is a code with what its sentence needs, never a sentence: the words belong to the screen, which has one
 * for every code here and one more for a code a kind of a later module produces. An ordinary refusal is this answer,
 * never a thrown error — the editor refuses a drop as often as it accepts one.
 *
 * The set of codes is closed. A refusal names the part it is about where the tree has one: for a part being added,
 * that is the identifier it was given.
 */
import type { Place } from './kind-descriptions.ts';
import type { Tree } from './tree.ts';

interface Refusals {
    /** No part of the tree has that identifier. */
    'no-such-part': { readonly partId: string };
    /** The kind of a part, or the shape of what opens under it, is one no description of this shop names. */
    'kind-not-described': { readonly kind: string };
    /** A part cannot be put inside itself or inside what it holds. */
    'part-inside-itself': { readonly partId: string };
    /** No part stands inside the part the change would put one in. */
    'place-holds-no-parts': { readonly partId: string; readonly kind: string };
    /** A part of that kind does not stand in the place the change would put it. */
    'kind-may-not-stand-here': { readonly partId: string; readonly kind: string; readonly place: Place };
    /** What opens under the part does not open in that place, or that deep. */
    'submenu-may-not-open-here': { readonly partId: string; readonly submenu: string; readonly place: Place };
    /** The change would leave what the part holds with nowhere to stand. */
    'inside-has-nowhere-to-stand': { readonly partId: string; readonly kind: string };
    /** The kind of the part has no field of that name, so the editor would be writing a field it does not know. */
    'field-not-described': { readonly kind: string; readonly field: string };
}

export type RefusalCode = keyof Refusals;

export const REFUSAL_CODES: readonly RefusalCode[] = Object.freeze([
    'no-such-part',
    'kind-not-described',
    'part-inside-itself',
    'place-holds-no-parts',
    'kind-may-not-stand-here',
    'submenu-may-not-open-here',
    'inside-has-nowhere-to-stand',
    'field-not-described',
]);

/** Why a change to the tree was refused. */
export type Refusal<K extends RefusalCode = RefusalCode> = { [P in K]: { readonly code: P } & Refusals[P] }[K];

export type Change =
    | { readonly ok: true; readonly tree: Tree }
    | { readonly ok: false; readonly refusal: Refusal };

export const changed = (tree: Tree): Change => ({ ok: true, tree });

export const refused = (refusal: Refusal): Change => ({ ok: false, refusal });
