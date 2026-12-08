/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the server says about one category group, over the page's JSON client and the `group` and `groupLinks`
 * addresses of its document: a POST of the part and the store view, and the answer read before the screen is given
 * it.
 *
 * Every answer is read, nothing is cast: a subcategory that does not hold stops the read with the place of the
 * member at fault, so the screen never lists half a subcategory, and the links the group becomes are read as the
 * stored fields they are, references and all, so the screen puts them into the menu without knowing what a reference
 * of that kind holds.
 */
import {
    at,
    ContractError,
    DEFAULT_DEADLINE_MS,
    filledText,
    items,
    record,
    text,
    wholeNumber,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { GroupConverting, GroupEntry, GroupViewing } from '../application/ports.ts';
import type { NewPart } from '../domain/category-group.ts';
import { isObject } from '../domain/field-values.ts';
import { readStored, type StoredObject } from '../domain/stored-values.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** One subcategory the group considers, as the server answers it. */
function groupEntry(value: unknown, path: string): GroupEntry {
    const fields = record(value, path);

    return {
        categoryId: wholeNumber(fields['category'], at(path, 'category')),
        title: text(fields['title'], at(path, 'title')),
        ownTitle: text(fields['own'], at(path, 'own')),
        badge: text(fields['badge'], at(path, 'badge')),
        leftOut: text(fields['leftOut'], at(path, 'leftOut')),
    };
}

/** The fields of a part, as the engine stores them: an object of fields and nothing else. */
function storedValues(value: unknown, path: string): StoredObject {
    const read = readStored(value, path);
    if (!read.ok) {
        throw new ContractError(read.path, 'a stored value');
    }
    if (!isObject(read.value)) {
        throw new ContractError(path, 'an object of fields');
    }

    return read.value;
}

/** A part the server worked out, and everything inside it. */
export function parseNewPart(value: unknown, path: string): NewPart {
    const fields = record(value, path);

    return {
        kind: filledText(fields['k'], at(path, 'k')),
        values: storedValues(fields['values'], at(path, 'values')),
        parts: items(fields['kids'], at(path, 'kids'), parseNewPart),
    };
}

/** The subcategories a group considers, as the `group` endpoint answers them. */
export const parseGroupEntries = (value: unknown, path: string): readonly GroupEntry[] =>
    items(record(value, path)['entries'], at(path, 'entries'), groupEntry);

/** The links a group becomes, as the `groupLinks` endpoint answers them. */
export const parseGroupLinks = (value: unknown, path: string): NewPart =>
    parseNewPart(record(value, path)['part'], at(path, 'part'));

export function pageGroupClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): GroupViewing & GroupConverting {
    const groups: GroupViewing & GroupConverting = {
        async read(partId: string, storeId: number, signal: AbortSignal): Promise<readonly GroupEntry[]> {
            const answer = await client.post(url('group'), { partId, storeId }, {
                signal,
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseGroupEntries(answer, '$');
        },
        async linksOf(partId: string, storeId: number, signal: AbortSignal): Promise<NewPart> {
            const answer = await client.post(url('groupLinks'), { partId, storeId }, {
                signal,
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseGroupLinks(answer, '$');
        },
    };

    return Object.freeze(groups);
}
