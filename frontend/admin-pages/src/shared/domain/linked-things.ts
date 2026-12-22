/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The things of the shop the draft links to — a category, a page — as the store views name them.
 *
 * A part whose title is left empty prints the name of what it links to, so the screen calls it by that name, in the
 * store view it is looking at; a store view that has no name for the thing gives way to the next one that does. The
 * server names what the stored draft links to; a reference is told apart from another by its members, whatever order
 * they were written in.
 */
import type { StoredObject, StoredValue } from './stored-values.ts';

/** One thing of the shop, as one store view names it. */
export interface LinkedThing {
    readonly name: string;
    /** The address of its page; null for a thing with no page of its own. */
    readonly address: string | null;
    /** The products its page lists; null for a thing that is no category. */
    readonly products: number | null;
}

/** A thing as the document carries it: the store view that names it and the reference that links to it. */
export interface KnownThing extends LinkedThing {
    readonly storeId: number;
    readonly reference: StoredObject;
}

/** What a value of a field links to; null when it is no reference, or when no store view names what it links to. */
export type LinkedThings = (value: StoredValue | undefined) => LinkedThing | null;

/** No name is known for anything. */
export const NOTHING_LINKED: LinkedThings = () => null;

/** Whether a value of a field is an object of members, as a reference is. */
const isObjectValue = (value: StoredValue | undefined): value is StoredObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** What tells one reference from another: its members, in one order. */
export const referenceKey = (reference: StoredObject): string =>
    JSON.stringify(Object.keys(reference).sort().map((member) => [member, reference[member]]));

/** What references link to, named by the first of the store views, in their order, that names each. */
export function linkedIn(known: readonly KnownThing[], storeIds: readonly (number | null)[]): LinkedThings {
    const named = new Map<string, LinkedThing>();
    for (const storeId of [...storeIds].reverse()) {
        for (const thing of known) {
            if (thing.storeId === storeId) {
                named.set(referenceKey(thing.reference), {
                    name: thing.name,
                    address: thing.address,
                    products: thing.products,
                });
            }
        }
    }

    return (value) => (isObjectValue(value) ? named.get(referenceKey(value)) ?? null : null);
}
