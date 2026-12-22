/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The names of what the menu links to, as the screen holds them: those the document carries, in the store view the
 * screen looks at, and those a search found for a thing added since, which the document could not carry yet.
 *
 * Every row, heading and sentence that names a part reads them through the context, so a part left untitled is
 * called by the same name wherever the screen speaks of it.
 */
import { createContext } from 'preact';
import { useCallback, useContext, useMemo, useState } from 'preact/hooks';
import { linkedIn, referenceKey, NOTHING_LINKED, type KnownThing, type LinkedThings } from '../domain/linked-things.ts';
import { isObject } from '../domain/field-values.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';

/** The page of the shop an address opens, as a person reads it: its path, without the shop's own address. */
export function pageOf(address: string): string {
    try {
        const page = new URL(address);

        return `${page.pathname}${page.search}`;
    } catch {
        return address;
    }
}

export interface LinkedNaming {
    readonly linked: LinkedThings;
    readonly inView?: LinkedThings;
    readonly names?: (reference: StoredObject, inherited?: string) => { readonly others: string; readonly shared?: string | undefined };
    /** Keeps the name a search found for a thing, in the store view it was searched in. */
    readonly learn: (reference: StoredObject, name: string) => void;
}

const NO_NAMING: LinkedNaming = Object.freeze({ linked: NOTHING_LINKED, learn: (): void => undefined });

export const LinkedNamingContext = createContext<LinkedNaming>(NO_NAMING);

/** What the references of the menu link to, as the screen names them. */
export function useLinked(): LinkedThings {
    const { linked, inView } = useContext(LinkedNamingContext);
    const catalogue = listedCatalogue(useCatalogueStanding());

    return useCallback((value) => {
        const selected = inView?.(value);
        if (catalogue && isObject(value)) {
            if (selected && selected.address !== null && (value['k'] !== 'cat' || selected.products !== null)) {
                return selected;
            }
            const id = value['id'];
            const category = value['k'] === 'cat' && catalogue.categories.find((one) => one.id === id);
            if (category) {
                return {
                    name: selected?.name ?? category.name,
                    address: selected?.address ?? category.url ?? null,
                    products: selected?.products ?? category.products,
                };
            }
            const page = value['k'] === 'cms' && catalogue.pages.find((one) => one.identifier === id);
            if (page) {
                return { name: selected?.name ?? page.title, address: page.url ?? null, products: null };
            }
        }

        return selected ?? linked(value);
    }, [catalogue, linked, inView]);
}

/** Keeps a name a search found. */
export const useLearnName = (): LinkedNaming['learn'] => useContext(LinkedNamingContext).learn;

/**
 * What a part that follows the thing it leads to is called: the name in every other store view, and the one it shows
 * where no store view says otherwise.
 *
 * @param shown The name the thing has in the store view looked at; undefined where the part follows nothing.
 */
export function useFollowedName(
    lead: StoredValue | undefined,
    shown: string | undefined
): { readonly others: string; readonly shared: string } {
    const { names } = useContext(LinkedNamingContext);
    const catalogue = listedCatalogue(useCatalogueStanding());
    if (!isObject(lead)) {
        return { others: '', shared: shown ?? '' };
    }
    const category = lead['k'] === 'cat' ? catalogue?.categories.find((one) => one.id === lead['id']) : undefined;
    const named = names?.(lead, lead['k'] === 'cat' && !category?.ownName ? shown : undefined);

    return { others: named?.others ?? '', shared: named?.shared || (shown ?? '') };
}

/**
 * @param known What the document says the draft links to, in each store view.
 * @param lookingAt The store view the screen looks at; null when there is none.
 * @param storeIds The store views the menu serves, whose names stand in, in their order, for one it has none in.
 */
export function useLinkedNaming(
    known: readonly KnownThing[],
    lookingAt: number | null,
    storeIds: readonly number[],
    stores: readonly { readonly id: number; readonly name: string; readonly isDefault: boolean }[],
    unsaved = true
): LinkedNaming {
    const [found, setFound] = useState<readonly KnownThing[]>([]);
    const learn = useCallback((reference: StoredObject, name: string): void => {
        if (lookingAt !== null) {
            setFound((before) => [
                ...before,
                { storeId: lookingAt, reference, name, address: null, products: null },
            ]);
        }
    }, [lookingAt]);
    const all = useMemo(() => unsaved ? [...known, ...found] : [...found, ...known], [known, found, unsaved]);
    const linked = useMemo(() => linkedIn(all, [lookingAt, ...storeIds]), [all, lookingAt, storeIds]);
    const inView = useMemo(() => linkedIn(all, [lookingAt]), [all, lookingAt]);

    const names = useCallback((reference: StoredObject, inherited?: string) => {
        const key = referenceKey(reference);
        const matches = all.filter((thing) => referenceKey(thing.reference) === key).reverse();
        const name = (id: number) => matches.find((thing) => thing.storeId === id)?.name;
        const shared = stores.find((store) => store.isDefault);
        const others = stores.flatMap((store) => {
            const title = name(store.id);

            const repeatsDefault = store.isDefault && title === inherited;

            return title && store.id !== lookingAt && !repeatsDefault ? [store.name + ': ' + title] : [];
        });

        return { others: others.join(' · '), shared: shared && name(shared.id) };
    }, [all, lookingAt, stores]);

    return useMemo(() => ({ linked, inView, learn, names }), [linked, inView, learn, names]);
}
