/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { startingDesign } from '../../test/draft-fixtures.ts';
import { editorUrl, loadAnswer, savedAnswer } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { pageEditorClient } from '../adapters/editor-client.ts';
import { mediaPathOf } from '../adapters/media-picture.ts';
import { applyEdit } from '../application/tree-edits.ts';
import { appendInsertion } from '../domain/blocks.ts';
import type { KindDescription } from '../domain/kind-descriptions.ts';
import { shownAt, shownPictureOf } from '../domain/shown-picture.ts';
import { isFields, type StoredObject } from '../domain/stored-values.ts';
import { printTree } from '../domain/tree-document.ts';
import { layoutTree } from './tree-layout.ts';

describe('the file named by a gallery directive address', () => {
    const addresses: readonly (readonly [string, string, string])[] = [
        ['one padding character', 'e3ttZWRpYSB1cmw9Ind5c2l3eWcvc2FsZS5qcGcifX0~', 'sale.jpg'],
        ['two padding characters and a UTF-8 name', 'e3ttZWRpYSB1cmw9Ind5c2l3eWcvYsWCxIVkLmpwZyJ9fQ~~', 'błąd.jpg'],
        ['a UTF-8 name without padding', 'e3ttZWRpYSB1cmw9Ind5c2l3eWcvw6l0w6kuanBnIn19', 'été.jpg'],
    ];

    for (const [name, encoded, file] of addresses) {
        it(`keeps the original filename with ${name}`, () => {
            const address = `https://admin.test/admin/cms/wysiwyg/directive/___directive/${encoded}/`;
            assert.equal(mediaPathOf(address), `wysiwyg/${file}`);
        });
    }
});

/** Loading the gallery removes the array method for the rest of the page's lifetime. */
async function afterGalleryLoads(run: () => void | Promise<void>): Promise<void> {
    const entries = Object.getOwnPropertyDescriptor(Array.prototype, 'entries');
    assert.ok(entries);
    try {
        assert.ok(Reflect.deleteProperty(Array.prototype, 'entries'));
        await run();
    } finally {
        Object.defineProperty(Array.prototype, 'entries', entries);
    }
}

const banner: KindDescription = {
    code: 'banner', label: 'Banner', places: ['column'], placeOfChildren: null, submenuField: null,
    startingValues: {}, startingChildren: [],
    fields: [{
        name: 'img', label: 'Picture', type: 'shownPicture', required: true,
        maxLength: null, minimum: null, maximum: null, choices: [], referenceKinds: [], fields: [], keyField: null,
    }],
};
const kinds = editorDescriptions();
const descriptions = { ...kinds, parts: [...kinds.parts, banner] };
const links = { id: 'help', k: 'links', hide: ['phone'], kids: [] };
const panel = (blocks: readonly StoredObject[]) => ({
    id: 'bags', k: 'item', sub: 'mega', link: { k: 'none' },
    kids: [{ id: 'column', k: 'col', w: 12, kids: blocks }],
});

describe('editing after opening the media gallery', () => {
    it('saves the chosen banner after its siblings and reloads the edited dimensions and store views', async () => {
        const tree = treeOf(storedTree([panel([links])]));
        const server = scriptedClient();
        const client = pageEditorClient(server.client, editorUrl);
        const design = startingDesign();
        const signal = new AbortController().signal;
        await afterGalleryLoads(async () => {
            const file = mediaPathOf('{{media url="wysiwyg/bags.jpg"}}');
            assert.ok(file);
            const img = shownAt(file, null, { width: 300, height: 200 });
            const insertion = appendInsertion(tree.parts, 'column', 'banner', { img });
            assert.ok(insertion);
            const added = applyEdit(tree, descriptions, { kind: 'add', insertion });
            assert.ok(added.ok);
            const part = added.tree.parts[0]?.children[0]?.children[1];
            assert.ok(part);
            const picture = shownPictureOf(part.values.img);
            assert.ok(picture);
            const edited = applyEdit(added.tree, descriptions, {
                kind: 'setField', change: { partId: part.id, field: 'img', value: { ...picture, w: 300, h: 200 } },
            });
            assert.ok(edited.ok);
            const saving = client.save({
                tree: edited.tree, design, placement: { place: 'header', storeIds: [2, 5] },
            }, 4, signal);
            server.answer(savedAnswer(5));
            assert.equal((await saving).kind, 'saved');
            const body = server.requests[0]?.body;
            assert.ok(isFields(body));
            const reading = client.read(signal);
            server.answer({ ...loadAnswer(5), tree: body.tree, placement: body.placement });
            const draft = await reading;
            assert.deepEqual(draft.placement, { place: 'header', storeIds: [2, 5] });
            assert.deepEqual(printTree(draft.tree), storedTree([panel([
                links, { id: part.id, k: 'banner', img: { file: 'wysiwyg/bags.jpg', w: 300, h: 200 } },
            ])]));
        });
    });

    it('shows the banner in its own position under the column', async () => {
        const tree = treeOf(storedTree([panel([links, { id: 'sale', k: 'banner' }])]));
        await afterGalleryLoads(() => {
            const rows = layoutTree(tree, descriptions, null).filter(entry => entry.type === 'row');
            assert.deepEqual(rows.map(row => [row.part.id, row.parentId, row.position]), [
                ['bags', null, 1], ['column', 'bags', 1], ['help', 'column', 1], ['sale', 'column', 2],
            ]);
        });
    });

    it('expands categories in catalogue order at the group’s position', async () => {
        const tree = treeOf(storedTree([
            { id: 'first', k: 'item', sub: 'none' }, { id: 'group', k: 'cats', root: { k: 'root' } },
        ]));
        await afterGalleryLoads(() => {
            const items = [8, 3].map(id => ({ kind: 'item', values: { link: { k: 'cat', id }, sub: 'none' }, parts: [] }));
            const expanded = applyEdit(tree, descriptions, { kind: 'expand', partId: 'group', items });
            assert.ok(expanded.ok);
            assert.deepEqual(expanded.tree.parts.map(part => part.values.link ?? part.id), [
                'first', { k: 'cat', id: 8 }, { k: 'cat', id: 3 }, 'group',
            ]);
        });
    });
});
