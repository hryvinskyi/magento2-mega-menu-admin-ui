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
    campaignVersion,
    DRAFT_REVISION,
    draftVersion,
    editorData,
    editorDocument,
    editorPhrases,
    editorUrl,
    liveFrom,
    lumaFamily,
    MENU_ID,
    readOnlyData,
} from '../../test/editor-document-fixtures.ts';
import { startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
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

    it('carries the store views the menu may be placed in, with their theme family, the menu holding their header and the wording of their titles', () => {
        const held = { id: 9, name: 'Trade menu' };
        const trade = { id: 3, name: 'Trade', family: 'standard', breakpoints: [{ name: 'm', width: 900 }], heldBy: held, today: '2026-12-10', code: 'trade', locale: 'en_US', isDefault: false };
        const document = parseEditorDocument(printed(editorData({ stores: [trade] })));

        assert.deepEqual(document.data.stores, [trade]);
    });

    it('says which version is open, the versions there are to choose, and how many changes the open one holds', () => {
        const changes = {
            tree: [{ kind: 'set', partId: 'i_bags', holderId: '', position: 0, fields: [{ field: 't', before: '"Bags"', after: '"Handbags"' }] }],
            design: [{ field: 'align', before: '"left"', after: '"center"' }],
        };
        const document = parseEditorDocument(printed(editorData({ versions: [draftVersion(), campaignVersion()], changes })));

        assert.deepEqual(document.data.version, { id: 31, kind: 'draft', name: 'Regular menu', note: '', startsAt: null, endsAt: null, revision: DRAFT_REVISION });
        assert.deepEqual(document.data.versions.map((version) => [version.id, version.kind, version.startsAt?.day ?? null]), [
            [31, 'draft', null],
            [40, 'campaign', 'Fri 27 Nov'],
        ]);
        assert.equal(document.data.changed, 2);
        assert.equal(document.url('versions'), editorUrl('versions'));
    });

    it('carries the theme families, their breakpoints and colours, and the named accents', () => {
        const document = parseEditorDocument(printed(editorData()));

        assert.deepEqual(document.data.families, [lumaFamily()]);
        assert.deepEqual(document.data.accentSwatches.map((swatch) => swatch.value), ['#7a4b1f', '#2f5d50', '#d98a5a']);
        assert.equal(document.data.pictureLoading, 'open');
        assert.equal(document.data.submenuLoading, 'page');
    });

    it('carries what is live, since when, and nothing for a menu never published', () => {
        const document = parseEditorDocument(printed(editorData()));

        assert.deepEqual(document.data.live, { design: startingDesign(), placement: startingPlacement() });
        assert.deepEqual(document.data.liveVersion, { number: 6, liveFrom: liveFrom(), savedBy: 'admin' });
        assert.equal(parseEditorDocument(printed(editorData({ live: null }))).data.live, null);
        assert.equal(parseEditorDocument(printed(editorData({ live: null }))).data.liveVersion, null);
    });

    it('carries what the other tabs and the view of the preview draw from', () => {
        const document = parseEditorDocument(printed(editorData()));

        assert.equal(document.data.mediaBrowserUrl, 'https://admin.test/admin/cms/wysiwyg_images/index/key/m1/');
        assert.deepEqual(document.data.customerGroups.map((group) => group.id), [0, 1, 2]);
        assert.equal(document.data.defaultCustomerGroup, 0);
        assert.deepEqual(document.data.pages.map((list) => list.storeId), [1, 2], 'the pages of each store view the menu serves');
        assert.deepEqual(document.data.pages[1]?.pages[0], {
            value: 'home',
            label: 'Home page',
            visit: { pageType: 'home', categoryId: null, cmsPage: null },
        });
        assert.equal(document.url('ruleVocabulary'), editorUrl('ruleVocabulary'));
        assert.equal(document.url('whoSees'), editorUrl('whoSees'));
        assert.equal(document.url('previewAddress'), editorUrl('previewAddress'));
    });

    it('carries what the draft links to, as each store view names it', () => {
        const linked = [
            { storeId: 1, reference: { k: 'cat', id: 11 }, name: 'Bags', address: 'https://shop.test/bags.html', products: 92 },
            { storeId: 2, reference: { k: 'cms', id: 'about-us' }, name: 'Über uns', address: null, products: null },
        ];

        assert.deepEqual(parseEditorDocument(printed(editorData({ linked }))).data.linked, linked);
    });

    const faulty: readonly (readonly [string, unknown, string])[] = [
        ['a draft without the revision a save must name', editorData({ draft: { version: 31 } }), place('data', 'draft', 'revision')],
        ['a menu without its id', editorData({ menu: { code: 'main-menu', name: 'Main menu', storeIds: [1] } }), place('data', 'menu', 'id')],
        ['nothing said about what the admin may do', editorData({ may: undefined }), place('data', 'may')],
        ['a live Design that is not one', editorData({ live: { design: { align: 'up' }, placement: { place: 'header', storeIds: [] } } }), place('data', 'live', 'design', 'align')],
        ['a breakpoint without its width', editorData({ families: [{ ...lumaFamily(), breakpoints: [{ name: 'm' }] }] }), place('data', 'families', 0, 'breakpoints', 0, 'width')],
        ['pictures loaded at a moment the shop has no setting for', editorData({ pictureLoading: 'later' }), place('data', 'pictureLoading')],
        ['submenus loaded at a moment the shop has no setting for', editorData({ submenuLoading: 'later' }), place('data', 'submenuLoading')],
        ['a version of a kind this screen does not know', editorData({ versions: [{ ...draftVersion(), kind: 'weekly' }] }), place('data', 'versions', 0, 'kind')],
        ['a linked thing whose reference holds a flag', editorData({ linked: [{ storeId: 1, reference: { k: 'cat', id: true }, name: 'Bags', address: null, products: null }] }), place('data', 'linked', 0, 'reference', 'id')],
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
