/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's island drawn from the document the server prints, through its real components, and found the way a
 * person finds it: the menu read as the screen opens, its bar in the tree, the three regions of the screen, a draft
 * that could not be read and read again, and what an admin who may not change the menu is offered.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import { RequestError } from '@hryvinskyi/admin-ui';
import { editorData, editorWording, readOnlyData, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const region = (key: string): HTMLElement => screen.getByRole('region', { name: worded(key) });

describe('the editor as it opens', () => {
    it('reads the menu its document names and shows its bar in the tree', async () => {
        const editor = drawEditor(editorData());

        assert.ok(screen.getByText(worded('editor.loading')), 'it says the menu is being read');
        await editor.read(treeOf(storedBar()));

        assert.equal(editor.reads(), 1);
        assert.ok(screen.getByRole('heading', { level: 1, name: 'Main menu' }));
        assert.ok(screen.getByText('editor.tree.count.other 2 %2 %3'), 'the bar it read is in the tree');
        assert.equal(screen.queryByText(worded('editor.loading')), null);
        assert.deepEqual([...editor.missing], [], 'every phrase the island asked for is one the page ships');
        assert.deepEqual(editor.errors, []);
    });

    it('draws the tree, the selected part’s form and the preview, each saying what it holds', async () => {
        const editor = drawEditor(editorData());

        await editor.read(treeOf(storedBar()));

        assert.ok(region('editor.tree.title'));
        assert.ok(screen.getByText(worded('editor.form.none')), 'nothing is selected yet');
        assert.ok(region('editor.preview.title'));
        assert.ok(screen.getByText(worded('editor.preview.unavailable')), 'this shop has no preview of a draft yet');
    });
});

describe('a draft that could not be read', () => {
    it('is said to be, with the storefront left alone, and is read again when asked', async () => {
        const editor = drawEditor(editorData());

        await editor.failRead(new RequestError('timeout'));

        assert.ok(screen.getByText(worded('editor.failed.title')));
        assert.ok(screen.getByText(worded('editor.failed.text')));
        assert.equal(screen.queryByRole('region', { name: worded('editor.tree.title') }), null, 'no empty tree stands in for it');

        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
        await editor.read(treeOf(storedBar()));

        assert.equal(editor.reads(), 2);
        await waitFor(() => assert.ok(screen.getByText('editor.tree.count.other 2 %2 %3')));
        assert.deepEqual(editor.errors.length, 1, 'the failure was reported once');
    });
});

describe('an admin who may see the menu but not change it', () => {
    it('is told so, and is shown no saving of a draft nothing changes', async () => {
        const editor = drawEditor(readOnlyData());

        await editor.read(treeOf(storedBar()));

        assert.ok(screen.getByText(worded('editor.readOnly')));
        assert.ok(screen.getByText('editor.tree.count.other 2 %2 %3'), 'the menu is still shown whole');
        assert.equal(screen.queryByText(/^editor\.save\./), null, 'nothing says a draft is being saved');
        assert.deepEqual(editor.saves, []);
    });
});
