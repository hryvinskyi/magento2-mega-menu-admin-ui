/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentence the screen says for each refusal of the kinds, in the page's own words.
 *
 * The model answers a refusal as a code with what its sentence needs; the words are here, one per code and no
 * fallback: a code the model gains later is a sentence this file must gain with it, which the compiler asks for
 * rather than a vague line asking the person to guess.
 *
 * A kind and a shape of submenu are named by their label, which the kinds' own descriptions carry, so a kind another
 * module brought reads as its own name; a place is named by the page's word for it.
 */
import { phrase, type Phrase } from '@hryvinskyi/admin-ui';
import type { Place } from '../domain/kind-descriptions.ts';
import type { Refusal, RefusalCode } from '../domain/tree-changes.ts';

/** The phrase that names each place a part can stand in. */
export const PLACE_PHRASES = {
    top: 'editor.place.top',
    dropdown: 'editor.place.dropdown',
    panel: 'editor.place.panel',
    column: 'editor.place.column',
    block: 'editor.place.block',
} as const satisfies Readonly<Record<Place, string>>;

/** What the things a refusal names are called on the screen. */
export interface RefusalNames {
    /** What a kind of part, or a shape of submenu, is called. */
    label(code: string): string;
    /** What a place is called. */
    place(place: Place): string;
}

const sentences: {
    readonly [C in RefusalCode]: (refusal: Refusal<C>, names: RefusalNames) => Phrase;
} = {
    'no-such-part': () => phrase('editor.refused.noSuchPart'),
    'kind-not-described': (refusal, names) => phrase('editor.refused.kindNotDescribed', names.label(refusal.kind)),
    'part-inside-itself': () => phrase('editor.refused.partInsideItself'),
    'place-holds-no-parts': (refusal, names) => phrase('editor.refused.placeHoldsNoParts', names.label(refusal.kind)),
    'kind-may-not-stand-here': (refusal, names) =>
        phrase('editor.refused.kindMayNotStandHere', names.label(refusal.kind), names.place(refusal.place)),
    'submenu-may-not-open-here': (refusal, names) =>
        phrase('editor.refused.submenuMayNotOpenHere', names.label(refusal.submenu), names.place(refusal.place)),
    'inside-has-nowhere-to-stand': (refusal, names) =>
        phrase('editor.refused.insideHasNowhereToStand', names.label(refusal.kind)),
    'field-not-described': (refusal, names) =>
        phrase('editor.refused.fieldNotDescribed', refusal.field, names.label(refusal.kind)),
};

/** What the screen says about a refusal of the kinds. */
export function refusalSentence<C extends RefusalCode>(refusal: Refusal<C>, names: RefusalNames): Phrase {
    return sentences[refusal.code](refusal, names);
}
