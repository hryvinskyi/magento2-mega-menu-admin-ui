/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree offers to do with its part: move it among its neighbours, copy it, add to it one of the
 * kinds that stand inside it, take it out.
 *
 * Nothing here decides what a kind allows. Every offer is one change of the model, and an offer is made only when
 * the model takes that change of the tree as it stands and that change leaves the tree another tree: so a part at
 * the first place is not offered a move up, which the model would take and nothing would move; a part nothing stands
 * inside is offered nothing to add; and a kind that could not stand inside this part is not listed. That way an
 * offer a person reads is an offer that does something, and a kind another module brings needs no change here.
 */
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import { glyphOf, type Descriptions, type KindDescription } from '../domain/kind-descriptions.ts';
import { locate, type Tree } from '../domain/tree.ts';

/** The things a row offers, in the order the menu reads them. */
export type OfferKind = 'moveUp' | 'moveDown' | 'duplicate' | 'add' | 'delete';

/** The glyph each kind of offer is drawn with; an added part is drawn with the glyph of the kind it adds. */
const OFFER_GLYPHS: Readonly<Record<OfferKind, string>> = Object.freeze({
    moveUp: 'expand_less',
    moveDown: 'expand_more',
    duplicate: 'content_copy',
    add: 'add',
    delete: 'delete',
});

/** The phrase each kind of offer is worded by; the phrase of an added part is filled with the kind's own name. */
const OFFER_PHRASES: Readonly<Record<OfferKind, string>> = Object.freeze({
    moveUp: 'editor.tree.menu.moveUp',
    moveDown: 'editor.tree.menu.moveDown',
    duplicate: 'editor.tree.menu.duplicate',
    add: 'editor.tree.menu.add',
    delete: 'editor.tree.menu.delete',
});

/** One thing a row's menu offers: what it does, how it reads, and the one change of the tree it makes. */
export interface RowOffer {
    readonly kind: OfferKind;
    /** The kind of part the offer adds; null for every offer that adds none. */
    readonly adds: KindDescription | null;
    readonly phrase: string;
    readonly glyph: string;
    /** Whether taking the offer destroys something a person built, so the menu may set it apart. */
    readonly destroys: boolean;
    readonly edit: TreeEdit;
}

const offer = (kind: OfferKind, edit: TreeEdit, adds: KindDescription | null = null): RowOffer => ({
    kind,
    adds,
    phrase: OFFER_PHRASES[kind],
    glyph: adds === null ? OFFER_GLYPHS[kind] : glyphOf(adds) || OFFER_GLYPHS[kind],
    destroys: kind === 'delete',
    edit,
});

/**
 * Everything the row of `partId` offers, in the order the menu reads it; nothing at all when the tree no longer has
 * that part, so a menu left open over a part that has gone offers nothing to take.
 */
export function rowOffers(tree: Tree, descriptions: Descriptions, partId: string): readonly RowOffer[] {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return [];
    }
    const where = { partId, parentId: located.parentId };
    const inside = located.part.children.length;
    const candidates: readonly RowOffer[] = [
        offer('moveUp', { kind: 'move', move: { ...where, index: located.index - 1 } }),
        offer('moveDown', { kind: 'move', move: { ...where, index: located.index + 1 } }),
        offer('duplicate', { kind: 'duplicate', partId }),
        ...descriptions.parts.map((kind) => offer(
            'add',
            { kind: 'add', insertion: { kind: kind.code, parentId: partId, index: inside, values: {} } },
            kind
        )),
        offer('delete', { kind: 'remove', partId }),
    ];

    return candidates.filter((candidate) => {
        const change = applyEdit(tree, descriptions, candidate.edit);

        return change.ok && change.tree !== tree;
    });
}
