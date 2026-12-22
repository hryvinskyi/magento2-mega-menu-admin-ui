/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's own design through the real screen: the inspector's last row leads to the Design tab, the form there
 * writes the part's `ds`, the tree marks the part and the inspector lists what it sets, and the save carries it. The
 * cases of every control are `part-design-form.test.tsx`'s; what is proven here is that the parts are joined.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { campaignVersion, editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, editorFacts, type DrawnEditor } from '../../test/editor-harness.tsx';
import { designedKinds } from '../../test/own-design-fixtures.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { locate, type Tree } from '../domain/tree.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

/** The editor open on a bar of two items whose kind describes a design of its own. */
async function opened(): Promise<DrawnEditor> {
    const editor = drawEditor(editorData({ partKinds: designedKinds() }));
    await editor.read(treeOf(storedBar()));

    return editor;
}

describe('a part’s own design', () => {
    it('is reached from the inspector’s last row, written by the form there, listed in the inspector and marked in the tree', async () => {
        const editor = await opened();

        fireEvent.click(screen.getByRole('treeitem', { name: /Sale/ }));
        assert.ok(screen.getByText(worded('editor.partDesign.row.none')), 'the row says there is none');
        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.row.open') }));
        assert.equal(screen.getByRole('button', { name: worded('editor.tabs.design') }).getAttribute('aria-pressed'), 'true');

        fireEvent.input(screen.getByRole('textbox', { name: 'Background' }), { target: { value: '#a13a1c' } });
        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.items') }));
        assert.ok(screen.getByText(worded('editor.partDesign.word.background')), 'the row lists what the part sets');
        assert.equal(screen.queryByText(worded('editor.partDesign.row.none')), null);

        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.backToItems') }));
        const sale = screen.getByRole('treeitem', { name: /Sale/ });
        assert.ok(sale.querySelector('[title^="editor.partDesign.mark"]') !== null, 'the row of the tree carries the mark');
        const bags = screen.getByRole('treeitem', { name: /Bags/ });
        assert.equal(bags.querySelector('[title^="editor.partDesign.mark"]'), null, 'and the part with none carries none');

        act(() => editor.time.advance(SAVE_AFTER_MS));
        const saved = editor.saves.at(-1);
        assert.ok(saved !== undefined, 'the autosave sent the draft');
        assert.deepEqual(locate(saved.tree.parts, 'i_sale')?.part.values['ds'], { bg: '#a13a1c' });
        assert.deepEqual(editor.errors, []);
        assert.deepEqual([...editor.missing], [], 'every phrase the design asked for is one the page ships');
    });

    it('is a campaign’s to change as every other field of its parts is, and is saved with the campaign', async () => {
        const saved: Tree[] = [];
        const data = editorData({ partKinds: designedKinds(), version: campaignVersion() });
        const editor = drawEditor(data, { campaigns: {
            saveCampaign: async ({ tree }) => {
                saved.push(tree);

                return { kind: 'saved', version: editorFacts(data).version };
            },
            scheduleCampaign: async () => assert.fail('nothing is scheduled'),
        } });
        await editor.read(treeOf(storedBar()));

        fireEvent.click(screen.getByRole('treeitem', { name: /Sale/ }));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.row.open') }));
        fireEvent.input(screen.getByRole('textbox', { name: 'Background' }), { target: { value: '#a13a1c' } });
        fireEvent.click(screen.getByRole('button', { name: worded('editor.save.campaign') }));

        assert.deepEqual(saved.map((tree) => locate(tree.parts, 'i_sale')?.part.values['ds']), [{ bg: '#a13a1c' }]);
    });
});
