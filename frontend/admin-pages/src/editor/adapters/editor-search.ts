/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The search over what a menu can link to, over the page's JSON client and the `search` address of its document: a
 * POST of the words, the store view and the page, and a page of matches read before the screen is given it.
 *
 * The reference of a match travels as the engine stores one and is read as stored fields, so the drawer writes it
 * into the tree without knowing what a reference of that kind holds. An answer that does not hold stops the read
 * with the place of the member at fault: a drawer never offers half a thing.
 */
import {
    at,
    bool,
    ContractError,
    DEFAULT_DEADLINE_MS,
    filledText,
    items,
    record,
    text,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { FoundPage, FoundThing, ThingSearching } from '../application/ports.ts';
import { isObject } from '../domain/field-values.ts';
import { readStored, type StoredObject } from '../domain/stored-values.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** A reference as the engine stores one: an object of fields and nothing else. */
function storedReference(value: unknown, path: string): StoredObject {
    const read = readStored(value, path);
    if (!read.ok) {
        throw new ContractError(read.path, 'a stored value');
    }
    if (!isObject(read.value)) {
        throw new ContractError(path, 'an object of fields');
    }

    return read.value;
}

/** One thing the search found. */
function foundThing(value: unknown, path: string): FoundThing {
    const fields = record(value, path);

    return {
        kind: filledText(fields['kind'], at(path, 'kind')),
        label: text(fields['label'], at(path, 'label')),
        reference: storedReference(fields['reference'], at(path, 'reference')),
        name: text(fields['name'], at(path, 'name')),
        path: text(fields['path'], at(path, 'path')),
    };
}

/** One page of what the search found. */
export function parseFoundPage(value: unknown, path: string): FoundPage {
    const fields = record(value, path);

    return {
        things: items(fields['matches'], at(path, 'matches'), foundThing),
        more: bool(fields['more'], at(path, 'more')),
    };
}

export function pageThingSearch(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): ThingSearching {
    const searching: ThingSearching = {
        async find(words: string, storeId: number, page: number, signal: AbortSignal): Promise<FoundPage> {
            const answer = await client.post(url('search'), { words, storeId, page }, {
                signal,
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseFoundPage(answer, '$');
        },
    };

    return Object.freeze(searching);
}
