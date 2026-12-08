/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The preview addresses the editor's document carries: one signed address for each store view the menu serves, which
 * the browser cannot write or alter, so the document is the only place the screen has one from. A shop with no
 * preview carries none, which is a document like any other.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { at, isContractError } from '@hryvinskyi/admin-ui';
import { editorData, editorDocument, editorPhrases } from '../../test/editor-document-fixtures.ts';
import { parseEditorDocument } from './editor-document.ts';

/** The place a member of the document stands, as the kit's readers name it. */
const place = (...keys: readonly (string | number)[]): string =>
    keys.reduce<string>((path, key) => (typeof key === 'number' ? `${path}[${key}]` : at(path, key)), '$');

const printed = (data: unknown): Record<string, unknown> => editorDocument(data, editorPhrases());

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

describe('the editor’s preview addresses', () => {
    it('are carried for each store view, in the order the document lists them', () => {
        const document = parseEditorDocument(printed(editorData({
            previews: [{ storeId: 2, address: GERMAN }, { storeId: 1, address: ENGLISH }],
        })));

        assert.deepEqual(document.data.previews, [
            { storeId: 2, address: GERMAN },
            { storeId: 1, address: ENGLISH },
        ]);
    });

    it('are none for a shop that has no preview, which is not a fault', () => {
        assert.deepEqual(parseEditorDocument(printed(editorData({ previews: [] }))).data.previews, []);
    });

    const faulty: readonly (readonly [string, unknown, string])[] = [
        ['no list of previews at all', editorData({ previews: undefined }), place('data', 'previews')],
        [
            'a preview with no address',
            editorData({ previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: '' }] }),
            place('data', 'previews', 1, 'address'),
        ],
    ];

    for (const [what, data, where] of faulty) {
        it(`are refused for ${what}, naming where it stands`, () => {
            assert.throws(
                () => parseEditorDocument(printed(data)),
                (error: unknown) => isContractError(error) && error.path === where,
                `${what}: expected a contract fault at ${where}`,
            );
        });
    }
});
