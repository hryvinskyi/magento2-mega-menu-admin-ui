/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor's island reads out of the document the page printed: which menu is open, the draft being edited
 * with the revision a save of it must name, whether the admin may change it, and the addresses of that menu's own
 * endpoints. A document missing any of it is no document: the screen says the menu could not be loaded rather than
 * saving against a revision nobody answered.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { at, isContractError } from '@hryvinskyi/admin-ui';
import {
    DRAFT_REVISION,
    editorData,
    editorDocument,
    editorPhrases,
    editorUrl,
    MENU_ID,
    readOnlyData,
} from '../../test/editor-document-fixtures.ts';
import { parseEditorDocument } from './editor-document.ts';

/** The place a member of the document stands, as the kit's readers name it. */
const place = (...keys: readonly (string | number)[]): string =>
    keys.reduce<string>((path, key) => (typeof key === 'number' ? `${path}[${key}]` : at(path, key)), '$');

const printed = (data: unknown): Record<string, unknown> => editorDocument(data, editorPhrases());

describe('the editor’s document', () => {
    it('says which menu is open, which draft of it is edited and the revision a save must name', () => {
        const document = parseEditorDocument(printed(editorData()));

        assert.deepEqual(document.data.menu, { id: MENU_ID, code: 'main-menu', name: 'Main menu', storeIds: [1, 2] });
        assert.deepEqual(document.data.draft, { version: 31, revision: DRAFT_REVISION });
        assert.equal(document.url('load'), editorUrl('load'));
        assert.equal(document.url('save'), editorUrl('save'));
    });

    it('says whether this admin may change the menu', () => {
        assert.equal(parseEditorDocument(printed(editorData())).data.mayChange, true);
        assert.equal(parseEditorDocument(printed(readOnlyData())).data.mayChange, false);
    });

    it('carries what every kind of the shop says about itself', () => {
        const document = parseEditorDocument(printed(editorData()));

        assert.deepEqual(document.data.descriptions.parts.map((kind) => kind.code), ['item', 'cats', 'links', 'future']);
    });

    const faulty: readonly (readonly [string, unknown, string])[] = [
        ['a draft without the revision a save must name', editorData({ draft: { version: 31 } }), place('data', 'draft', 'revision')],
        ['a menu without its id', editorData({ menu: { code: 'main-menu', name: 'Main menu', storeIds: [1] } }), place('data', 'menu', 'id')],
        ['nothing said about what the admin may do', editorData({ may: undefined }), place('data', 'may')],
    ];

    for (const [what, data, where] of faulty) {
        it(`is refused for ${what}, naming where it stands`, () => {
            assert.throws(
                () => parseEditorDocument(printed(data)),
                (error: unknown) => isContractError(error) && error.path === where,
                `${what}: expected a contract fault at ${where}`,
            );
        });
    }
});
