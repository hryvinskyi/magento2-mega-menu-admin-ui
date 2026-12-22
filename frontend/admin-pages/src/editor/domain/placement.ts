/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where a menu is shown: in the header, in place of the theme's own category menu, or wherever a widget or a layout
 * puts it by hand; and the store views it serves. The store views are a set: switching one on twice serves it once,
 * and two placements whose store views came in another order are the same placement.
 */
import { at, atIndex, isFields } from './stored-values.ts';

/** The places a menu can be shown in, as the engine names them. */
export const PLACES = ['header', 'manual'] as const;

export type Place = (typeof PLACES)[number];

export interface Placement {
    readonly place: Place;
    /** The store views it serves, by id. */
    readonly storeIds: readonly number[];
}

export type ParsedPlacement =
    | { readonly ok: true; readonly placement: Placement }
    | { readonly ok: false; readonly path: string };

const isPlace = (value: unknown): value is Place => PLACES.some((place) => place === value);

/** A placement read from what the server sent, or the place of the first value no placement can hold. */
export function parsePlacement(value: unknown, path: string): ParsedPlacement {
    if (!isFields(value)) {
        return { ok: false, path };
    }
    const place = value['place'];
    if (!isPlace(place)) {
        return { ok: false, path: at(path, 'place') };
    }
    const listed = value['storeIds'];
    if (!Array.isArray(listed)) {
        return { ok: false, path: at(path, 'storeIds') };
    }
    const entries: readonly unknown[] = listed;
    const storeIds: number[] = [];
    for (const entry of entries) {
        if (typeof entry !== 'number' || !Number.isInteger(entry)) {
            return { ok: false, path: atIndex(at(path, 'storeIds'), storeIds.length) };
        }
        storeIds.push(entry);
    }

    return { ok: true, placement: { place, storeIds } };
}

/** Whether two placements show the menu in the same place for the same store views. */
export function samePlacement(one: Placement, other: Placement): boolean {
    const served = new Set(one.storeIds);

    return one.place === other.place
        && served.size === new Set(other.storeIds).size
        && other.storeIds.every((storeId) => served.has(storeId));
}

/** The store views as they stand once the menu went live placed so: a header it took is held by no other menu. */
export const withHeadersTaken = <S extends { readonly id: number; readonly heldBy: unknown }>(
    stores: readonly S[], placement: Placement
): readonly (S | (S & { readonly heldBy: null }))[] => stores.map((store) => (
        placement.place === 'header' && placement.storeIds.includes(store.id) ? { ...store, heldBy: null } : store
    ));

/** The placement with one store view served or no longer served; the store views in ascending order. */
export function withStoreView(placement: Placement, storeId: number, served: boolean): Placement {
    const others = placement.storeIds.filter((one) => one !== storeId);
    const storeIds = served ? [...others, storeId] : others;

    return { ...placement, storeIds: storeIds.sort((one, other) => one - other) };
}

/** The placement moved to another place, serving the same store views. */
export const withPlace = (placement: Placement, place: Place): Placement => ({ ...placement, place });
