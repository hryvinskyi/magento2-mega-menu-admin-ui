/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The shape of the editor's screen: two columns, and one pane at a time in the first of them.
 *
 * Drawn through the island, because that is where the shape is: which pane the column holds is read from the part
 * that is chosen and from whether the person is adding, and both are the screen's own facts. What each pane says is
 * each pane's own test; this file is about where they stand and where the keyboard is left.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

/** The editor's grid: the columns the stylesheet lays out. */
function grid(editor: DrawnEditor): Element {
    const found = editor.container.querySelector('.mega-menu-editor');
    assert.ok(found !== null, 'the island draws the editor’s columns');

    return found;
}

/** The column the menu and its panes stand in. */
function column(editor: DrawnEditor): Element {
    const first = grid(editor).firstElementChild;
    assert.ok(first !== null, 'the grid has a first column');

    return first;
}

/** The way back to the items of the menu, from a part's settings and from the pane that adds. */
const backToItems = (): HTMLElement => screen.getByRole('button', { name: worded('editor.tabs.backToItems') });

/** The editor open on a bar of two items. */
async function openOnBar(): Promise<DrawnEditor> {
    const editor = drawEditor(editorData());
    await editor.read(treeOf(storedBar()));

    return editor;
}

describe('the editor’s screen', () => {
    it('stands in two columns, the menu’s first and the storefront last', async () => {
        const editor = await openOnBar();

        const columns = [...grid(editor).children];

        assert.equal(columns.length, 2, 'two columns and nothing else');
        assert.ok(column(editor).querySelector('[role="tree"]') !== null, 'the menu stands in the first');
        assert.ok(
            grid(editor).lastElementChild === screen.getByRole('region', { name: worded('editor.preview.title') }),
            'the storefront stands last, so a narrow page puts it under the menu'
        );
    });
});

describe('choosing a part of the menu', () => {
    it('opens its settings where the tree was, and takes the keyboard with them', async () => {
        const editor = await openOnBar();

        fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));

        assert.equal(screen.queryAllByRole('treeitem').length, 0, 'the tree’s rows have left the column');
        assert.ok(column(editor).contains(screen.getByRole('heading', { name: 'Bags' })), 'the part’s pane is there');
        assert.ok(screen.getByLabelText('Badge'), 'with the fields its kind describes');
        assert.ok(document.activeElement === backToItems(), 'the keyboard is in the pane’s head, not on the page’s body');
    });

    it('is undone by the pane’s way back, which leaves the keyboard on the part’s own row', async () => {
        const editor = await openOnBar();
        fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));

        fireEvent.click(backToItems());

        assert.ok(screen.getByRole('treeitem', { name: /Bags/ }), 'the tree stands in the column again');
        assert.ok(screen.queryByLabelText('Badge') === null, 'the part’s fields are gone');
        assert.equal(
            document.activeElement?.getAttribute('data-part-id'),
            'i_bags',
            'the keyboard is back on the row the settings were opened from'
        );
        assert.deepEqual([...editor.missing], [], 'every phrase the panes asked for is one the page ships');
    });
});

describe('choosing what to add to the menu', () => {
    it('opens in the column rather than over the page', async () => {
        const editor = await openOnBar();

        fireEvent.click(screen.getByRole('button', { name: worded('editor.add.open') }));

        assert.ok(column(editor).contains(screen.getByRole('searchbox')), 'what is searched stands in the column');
        assert.ok(
            screen.getByRole('heading', { name: worded('editor.add.title') }),
            'and the head of the tree adds to the bar, no part of the menu being the one added into'
        );
        assert.ok(screen.queryByRole('dialog') === null, 'nothing stands over the page');
        assert.equal(screen.queryAllByRole('treeitem').length, 0, 'the tree has given the column over to it');

        fireEvent.click(backToItems());

        assert.ok(screen.getByRole('treeitem', { name: /Bags/ }), 'the way back shows the menu again');
        assert.ok(screen.queryByRole('searchbox') === null, 'and the search is gone');
        assert.ok(
            document.activeElement === screen.getByRole('button', { name: worded('editor.add.open') }),
            'and the keyboard is on the control that opened it, no part having been chosen'
        );
    });
});

describe('the head of a part’s pane', () => {
    /** A bar item whose dropdown holds one item of its own. */
    const dropdown = (): StoredValue => ({
        id: 'i_bags',
        k: 'item',
        t: { '*': 'Bags' },
        link: { k: 'none' },
        sub: 'drop',
        kids: [{ id: 'i_totes', k: 'item', t: { '*': 'Totes' }, link: { k: 'none' }, sub: 'none' }],
    });

    it('says what the part is called, where it stands and what kind it is', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedTree([dropdown()])));

        fireEvent.click(screen.getByRole('treeitem', { name: /Totes/ }));

        assert.ok(screen.getByRole('heading', { name: 'Totes' }), 'the part’s own name is the pane’s title');
        assert.ok(screen.getByText(`${worded('editor.form.bar')} › Bags`), 'the trail names the bar and its item');
        assert.ok(screen.getByText(worded('editor.form.linkItem')), 'and what it is stands beside them');
    });
});
