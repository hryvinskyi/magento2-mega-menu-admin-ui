/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The listing of the categories and the pages a menu can lead to, over the page's JSON client and the `catalogue`
 * address of its document: a read of the whole list in the store view the editor is looking at, checked member by
 * member before the screen is given it, so a pane never shows half a catalogue.
 */
import {
    at,
    bool,
    items,
    READ_DEADLINE_MS,
    record,
    text,
    wholeNumber,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { CatalogueListing } from '../application/ports.ts';
import type { Catalogue, CatalogueCategory, CataloguePage } from '../domain/catalogue-rows.ts';
import type { EditorEndpointName } from './editor-document.ts';

function category(value: unknown, path: string): CatalogueCategory {
    const fields = record(value, path);

    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        parentId: wholeNumber(fields['parentId'], at(path, 'parentId')),
        level: wholeNumber(fields['level'], at(path, 'level')),
        name: text(fields['name'], at(path, 'name')),
        ownName: bool(fields['ownName'], at(path, 'ownName')),
        ...(fields['tabEligible'] === undefined ? {} : { tabEligible: bool(fields['tabEligible'], at(path, 'tabEligible')) }),
        ...(fields['included'] === undefined ? {} : { included: bool(fields['included'], at(path, 'included')) }),
        products: wholeNumber(fields['products'], at(path, 'products')),
        url: text(fields['url'], at(path, 'url')),
        active: bool(fields['active'], at(path, 'active')),
    };
}

function page(value: unknown, path: string): CataloguePage {
    const fields = record(value, path);

    return {
        identifier: text(fields['identifier'], at(path, 'identifier')),
        title: text(fields['title'], at(path, 'title')),
        url: text(fields['url'], at(path, 'url')),
        active: bool(fields['active'], at(path, 'active')),
    };
}

/** What the shop answered, read as the catalogue the panes list. */
export function parseCatalogue(value: unknown, path: string): Catalogue {
    const fields = record(value, path);

    return {
        categories: items(fields['categories'], at(path, 'categories'), category),
        pages: items(fields['pages'], at(path, 'pages'), page),
        ...(fields['blocks'] === undefined ? {} : {
            blocks: items(fields['blocks'], at(path, 'blocks'), (value, row) => {
                const block = record(value, row);

                return {
                    identifier: text(block['identifier'], at(row, 'identifier')),
                    title: text(block['title'], at(row, 'title')),
                };
            }),
        }),
        ...(fields['attributes'] === undefined ? {} : {
            attributes: items(fields['attributes'], at(path, 'attributes'), (value, row) => {
                const attribute = record(value, row);

                return {
                    code: text(attribute['code'], at(row, 'code')),
                    label: text(attribute['label'], at(row, 'label')),
                    ...(attribute['heading'] === undefined ? {} : { heading: text(attribute['heading'], at(row, 'heading')) }),
                };
            }),
        }),
        ...(fields['categoryLink'] === undefined ? {} : { categoryLink: text(fields['categoryLink'], at(path, 'categoryLink')) }),
    };
}

export function pageCatalogueListing(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): CatalogueListing {
    const listing: CatalogueListing = {
        async of(storeId: number, signal: AbortSignal): Promise<Catalogue> {
            const address = url('catalogue');
            const joined = address.includes('?') ? '&' : '?';
            const answer = await client.get(`${address}${joined}storeId=${String(storeId)}`, {
                signal,
                timeoutMs: READ_DEADLINE_MS,
            });

            return parseCatalogue(answer, '$');
        },
    };

    return Object.freeze(listing);
}
