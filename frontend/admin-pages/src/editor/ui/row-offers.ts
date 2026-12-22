/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree offers to do with its part: move it among its neighbours, copy it, add inside it, take it
 * out.
 *
 * Nothing here decides what a kind allows. Every offer is one change of the model, and an offer the model would
 * refuse — or would take while nothing moved, as a move up from the first place — is marked as one nobody can take
 * rather than left out. A row's menu then holds the same offers in the same order wherever that row stands, so the
 * place of a thing as grave as taking a part out does not move under the pointer from row to row. A refused offer
 * keeps the change it stands for, since nothing can take it.
 *
 * Adding is the exception, because there is nothing to mark: a part nothing stands inside is offered no adding at
 * all. Where one kind stands inside the part, the offer adds one as it is taken, there being nothing to choose;
 * where several do, it opens the pane that asks which, since a row's menu is no place to choose among them. Which
 * kinds those are is the model's answer, so a kind another module brings needs no change here.
 */
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import { kindsInside } from '../domain/additions.ts';
import { placeInside } from '../domain/containment.ts';
import { glyphOf, type Descriptions, type KindDescription, type Place } from '../domain/kind-descriptions.ts';
import { titleToCopy } from '../domain/part-title.ts';
import { opensTabs } from '../domain/tab-source.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';

/** The things a row offers, in the order the menu reads them. */
export type OfferKind = 'moveUp' | 'moveDown' | 'duplicate' | 'add' | 'delete';

/**
 * Whoever can do the things an offer does, each saying what it answers with. An offer tells the one it is taken by
 * rather than being asked what it is, so nothing reads an offer to tell one kind of doing from another, and a doing
 * added here is a thing every taker is made to answer for.
 */
export interface OfferDoers<T> {
    /** Changes the menu. */
    readonly edit: (edit: TreeEdit) => T;
    /** Opens what may be added inside this part, there being more than one kind to choose from. */
    readonly addInto: (partId: string) => T;
}

/** The glyph each kind of offer is drawn with; an added part is drawn with the glyph of the kind it adds. */
const OFFER_GLYPHS: Readonly<Record<OfferKind, string>> = Object.freeze({
    moveUp: 'arrow_upward',
    moveDown: 'arrow_downward',
    duplicate: 'content_copy',
    add: 'add',
    delete: 'delete',
});

/**
 * The phrase each kind of offer is worded by. The adding worded here is the one for a part whose parts stand in no
 * place the screen words; the others read by the phrase of their place, above.
 */
const OFFER_PHRASES: Readonly<Record<OfferKind, string>> = Object.freeze({
    moveUp: 'editor.tree.menu.moveUp',
    moveDown: 'editor.tree.menu.moveDown',
    duplicate: 'editor.tree.menu.duplicate',
    add: 'editor.tree.menu.addInto',
    delete: 'editor.tree.menu.delete',
});

/** How the adding reads, by the place of the parts that are added: what stands there is what the offer names. */
const ADD_PHRASES: Readonly<Record<Place, string>> = Object.freeze({
    top: 'editor.tree.menu.addInto',
    dropdown: 'editor.tree.menu.addItem',
    panel: 'editor.tree.menu.addColumn',
    column: 'editor.tree.menu.addBlock',
    block: 'editor.tree.menu.addInto',
});

/** One thing a row's menu offers: what it does, how it reads, and whether anybody can take it. */
export interface RowOffer {
    readonly kind: OfferKind;
    /** The kind of part the offer adds; null for every offer that adds none, and for the adding that asks which. */
    readonly adds: KindDescription | null;
    readonly phrase: string;
    readonly glyph: string;
    /** Whether taking the offer destroys something a person built, so the menu may set it apart. */
    readonly destroys: boolean;
    /** Whether the offer is made and cannot be taken: the model refuses it, or would leave the menu as it is. */
    readonly disabled: boolean;
    /** Does what the offer stands for, through the one of the doers it is the offer of. */
    readonly taken: <T>(doers: OfferDoers<T>) => T;
}

const offer = (
    kind: OfferKind,
    taken: <T>(doers: OfferDoers<T>) => T,
    disabled: boolean,
    adds: KindDescription | null = null,
    phrase: string = OFFER_PHRASES[kind]
): RowOffer => ({
    kind,
    adds,
    phrase,
    glyph: adds === null ? OFFER_GLYPHS[kind] : glyphOf(adds) || OFFER_GLYPHS[kind],
    destroys: kind === 'delete',
    disabled,
    taken,
});

/** An offer of one change of the menu. */
const changing = (edit: TreeEdit) => <T, >(doers: OfferDoers<T>): T => doers.edit(edit);

/**
 * What the row offers to add: nothing, the one kind that stands inside the part, or the pane that asks which.
 *
 * A block of links offers nothing, since its links are added in its own settings, and so does an item that opens
 * tabs, since a column added to it would be added to every tab at once.
 */
function addOffers(tree: Tree, descriptions: Descriptions, part: Part): readonly RowOffer[] {
    const place = placeInside(descriptions, part.kind, part.values);
    if (place === 'block' || opensTabs(descriptions, part)) {
        return [];
    }
    const inside = kindsInside(descriptions, tree, part.id);
    const phrase = place === null ? OFFER_PHRASES.add : ADD_PHRASES[place];
    const only = inside.length === 1 ? inside[0] : undefined;
    if (only !== undefined) {
        return [offer('add', changing({ kind: 'add', insertion: only.insertion }), false, only.kind, phrase)];
    }

    return inside.length === 0
        ? []
        : [offer('add', <T, >(doers: OfferDoers<T>): T => doers.addInto(part.id), false, null, phrase)];
}

/**
 * Everything the row of `partId` offers, in the order the menu reads it; nothing at all when the tree no longer has
 * that part, so a menu left open over a part that has gone offers nothing to take. `copied` words the title of the
 * copy of a part that has a title of its own.
 */
export function rowOffers(
    tree: Tree,
    descriptions: Descriptions,
    partId: string,
    copied: (title: string) => string
): readonly RowOffer[] {
    const located = locate(tree.parts, partId);
    if (located === null) {
        return [];
    }
    const where = { partId, parentId: located.parentId };
    const title = titleToCopy(descriptions, located.part);
    /** An offer of one change, out of reach when the model refuses it or nothing would come of it. */
    const made = (kind: OfferKind, edit: TreeEdit): RowOffer => {
        const change = applyEdit(tree, descriptions, edit);

        return offer(kind, changing(edit), !(change.ok && change.tree !== tree));
    };

    return [
        made('moveUp', { kind: 'move', move: { ...where, index: located.index - 1 } }),
        made('moveDown', { kind: 'move', move: { ...where, index: located.index + 1 } }),
        made('duplicate', { kind: 'duplicate', partId, title: title === null ? null : copied(title) }),
        ...addOffers(tree, descriptions, located.part),
        made('delete', { kind: 'remove', partId }),
    ];
}
