/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The blocks of a panel as a person works them: the columns of the panel listed, the blocks of a column listed, a
 * block added from the kinds the shop describes, moved to another column or taken out, and that screen reached from
 * the editor itself.
 *
 * The cases of each rule are the domain's (`blocks.test.ts`); what is proven here is that the region draws what the
 * descriptions give, and hands the menu the change the person chose.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import {
    describedField,
    describedItem,
    describedKind,
    describedLinks,
    describedReferences,
    describedSubmenus,
    editorData,
    editorWording,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';

afterEach(cleanup);

/** A phrase as the tests word it, with the values it is given filled in. */
const worded = (key: string, ...values: readonly (string | number)[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, String(value)), editorWording(key));

const panelItem = (kids: readonly StoredValue[]): StoredValue =>
    ({ id: 'it1', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'mega', kids });

const panel = (): Tree => treeOf(storedTree([panelItem([
    { id: 'colA', k: 'col', w: 6, kids: [{ id: 'b1', k: 'links', t: { '*': 'Help' }, kids: [] }] },
    { id: 'colB', k: 'col', w: 6, kids: [] },
])]));

const partOf = (from: Tree, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null);

    return found.part;
};

describe('the editor with a panel in its bar', () => {
    const describedColumn = (): Record<string, unknown> => describedKind({
        code: 'col',
        label: 'A column',
        places: ['panel'],
        placeOfChildren: 'column',
        startingValues: { w: 12 },
        fields: [describedField({ name: 'w', label: 'Width', type: 'number', minimum: 1, maximum: 12, required: true })],
    });
    const shop = (): unknown => editorData({
        partKinds: [describedItem(), describedColumn(), describedLinks()],
        submenuShapes: describedSubmenus(),
        referenceKinds: describedReferences(),
    });

    it('opens a listed block from its column', async () => {
        const editor = drawEditor(shop());
        await editor.read(panel());
        fireEvent.click(screen.getAllByRole('treeitem')[1] ?? document.body);
        fireEvent.click(screen.getByRole('button', { name: worded('editor.form.open', 'Help') }));
        assert.ok(screen.getByRole('heading', { name: 'Help' }));
    });

    it('adds a column after the ones the panel holds, as wide as the row has room for and never too narrow to read', async () => {
        const editor = drawEditor(shop());
        await editor.read(panel());
        fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
        assert.ok(screen.getByText('editor.form.columns l %2 %3'));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.blocks.add.panel') }));
        act(() => editor.time.advance(SAVE_AFTER_MS));
        const saved = editor.saves[0];
        assert.ok(saved);
        const columns = partOf(saved.tree, 'it1').children;
        assert.deepEqual(columns.map((column) => column.id).slice(0, 2), ['colA', 'colB']);
        assert.deepEqual(columns[2]?.values, { w: 2 });
    });

    it('adds the block chosen in the column it was chosen in, shows it in the tree and saves it', async () => {
        const editor = drawEditor(shop());
        await editor.read(treeOf(storedTree([panelItem([{ id: 'colA', k: 'col', w: 12, kids: [] }])])));
        const rows = (): readonly HTMLElement[] => screen.queryAllByRole('treeitem');
        assert.equal(rows().length, 2);

        fireEvent.click(rows()[1] ?? document.body);
        fireEvent.click(screen.getByRole('button', { name: worded('editor.blocks.add.column') }));
        fireEvent.click(screen.getByRole('button', { name: /Links/ }));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.backToItems') }));
        await waitFor(() => assert.equal(rows().length, 3));
        assert.match(rows()[2]?.textContent ?? '', /Links/);
        act(() => editor.time.advance(SAVE_AFTER_MS));
        const saved = editor.saves[0];
        assert.ok(saved !== undefined);
        assert.deepEqual(partOf(saved.tree, 'colA').children.map((child) => child.kind), ['links']);
    });
});
