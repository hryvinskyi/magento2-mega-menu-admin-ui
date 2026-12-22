/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Dragging a part of the menu on the editor's own screen: the tree it draws, the menu it asks, and what is saved. The
 * drop is handed to the kinds of the shop, so a drop they accept moves the part and a drop they refuse moves nothing
 * and is said.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import {
    describedField,
    describedItem,
    describedKind,
    describedLinks,
    describedReferences,
    describedSubmenus,
    editorData,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, expandRow } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { StoredValue } from '../domain/stored-values.ts';

afterEach(cleanup);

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

const titled = (id: string, title: string, extra: Record<string, StoredValue> = {}): StoredValue =>
    ({ id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub: 'none', ...extra });

const rows = (): readonly string[] => screen.getAllByRole('treeitem').map((element) => element.getAttribute('data-part-id') ?? '');

const slot = (parentId: string | null, index: number): HTMLElement => {
    const found = document.querySelector<HTMLElement>(`[data-slot-parent="${parentId ?? ''}"][data-slot-index="${String(index)}"]`);
    if (found === null) {
        throw new Error(`No place ${String(index)} of ${parentId ?? 'the bar'} is drawn`);
    }

    return found;
};

const dragTo = async (part: string, parentId: string | null, index: number): Promise<void> => {
    const row = document.querySelector<HTMLElement>(`[data-part-id="${part}"]`);
    assert.ok(row);
    fireEvent.dragStart(row);
    await waitFor(() => assert.ok(slot(parentId, index)));
    fireEvent.dragOver(slot(parentId, index));
    fireEvent.drop(slot(parentId, index));
};

describe('dragging a part of the bar above another', () => {
    it('shows it there, and saves the menu with it there', async () => {
        const editor = drawEditor(shop());
        await editor.read(treeOf(storedTree([titled('a', 'Bags'), titled('b', 'Sale'), titled('c', 'Shoes')])));

        await dragTo('c', null, 0);

        await waitFor(() => assert.deepEqual(rows(), ['c', 'a', 'b']));
        act(() => editor.time.advance(SAVE_AFTER_MS));
        assert.deepEqual(editor.saves.map((save) => save.tree.parts.map((part) => part.id)), [['c', 'a', 'b']]);
    });
});

describe('dropping a block in the bar', () => {
    it('moves nothing, saves nothing, and says why', async () => {
        const editor = drawEditor(shop());
        const panel = titled('a', 'Bags', {
            sub: 'mega',
            kids: [{ id: 'col', k: 'col', w: 12, kids: [{ id: 'block', k: 'links', kids: [] }] }],
        });
        await editor.read(treeOf(storedTree([panel, titled('b', 'Sale')])));
        expandRow('col');

        await dragTo('block', null, 0);

        await waitFor(() => assert.ok(screen.getByRole('alert')));
        assert.match(within(screen.getByRole('alert')).getByText(/editor\.refused\.kindMayNotStandHere/).textContent ?? '', /Links/);
        assert.deepEqual(rows(), ['a', 'col', 'block', 'b']);
        act(() => editor.time.advance(SAVE_AFTER_MS));
        assert.deepEqual(editor.saves, []);
    });
});
