/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Adding to one part of the menu instead of to the bar, from the row of that part.
 *
 * Drawn through the island, because the part added into travels from a row's menu through the screen's column to the
 * pane and from there into the model: each piece of that is sound on its own, and what is asked here is whether the
 * whole carries the part the person pointed at. The panes themselves are `add-pane.test.tsx`, which offers a row
 * holds are `row-offers.test.ts`.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';

afterEach(cleanup);

/** A phrase as the tests word it, with the values it is given filled in. */
const worded = (key: string, ...values: readonly string[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, value), editorWording(key));

/** The draft the editor opens on: a bar of one item whose dropdown holds one item of its own. */
const dropdown = (): unknown => ({
    v: 1,
    kids: [{
        id: 'i_bags',
        k: 'item',
        t: { '*': 'Bags' },
        link: { k: 'none' },
        sub: 'drop',
        kids: [{ id: 'i_totes', k: 'item', t: { '*': 'Totes' }, link: { k: 'none' }, sub: 'none' }],
    }],
});

async function openOnDropdown(): Promise<DrawnEditor> {
    const editor = drawEditor(editorData());
    await editor.read(treeOf(dropdown()));

    return editor;
}

const menuOf = (name: string): HTMLElement =>
    screen.getByRole('button', { name: new RegExp(`editor\\.tree\\.menu\\.open ${name}`) });

describe('the part a row’s menu adds inside', () => {
    it('is what the pane adds into, and holds what is added rather than the bar holding it', async () => {
        const editor = await openOnDropdown();

        fireEvent.click(menuOf('Bags'));
        fireEvent.click(screen.getByRole('menuitem', { name: /editor\.tree\.menu\.addInto/ }));

        assert.ok(
            screen.getByRole('heading', { name: worded('editor.add.under', 'Bags') }),
            'the pane says which part of the menu it is adding into'
        );

        const form = screen.getByRole('group', { name: worded('editor.add.own.title') });
        fireEvent.input(within(form).getByLabelText('Title'), { target: { value: 'Boots' } });
        fireEvent.change(within(form).getByLabelText('Links to'), { target: { value: 'none' } });
        fireEvent.click(within(form).getByRole('button', { name: worded('editor.add.own.add') }));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.pane.back') }));

        assert.equal(
            screen.getByRole('treeitem', { name: /Boots/ }).getAttribute('aria-level'),
            '2',
            'what was added stands inside the item the menu was opened on, one level in from the bar'
        );
        assert.equal(screen.getAllByRole('treeitem').length, 3, 'and the bar holds the one item it held');
        assert.equal(
            document.activeElement?.getAttribute('data-part-id'),
            'i_bags',
            'the way back leaves the keyboard on the row the pane was opened from'
        );
        assert.deepEqual([...editor.missing], [], 'every phrase the pane asked for is one the page ships');
        assert.deepEqual(editor.errors, []);
    });
});
