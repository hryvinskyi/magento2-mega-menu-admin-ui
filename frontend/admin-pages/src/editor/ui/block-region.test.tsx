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
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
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
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, drawInPage } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { Descriptions, KindDescription } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import { BlockRegion } from './BlockRegion.tsx';

afterEach(cleanup);

/** A phrase as the tests word it, with the values it is given filled in. */
const worded = (key: string, ...values: readonly (string | number)[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, String(value)), editorWording(key));

const panelItem = (kids: readonly StoredValue[]): StoredValue =>
    ({ id: 'it1', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'mega', kids });

const columns = (): readonly StoredValue[] => [
    {
        id: 'colA',
        k: 'col',
        w: 6,
        kids: [{ id: 'b1', k: 'links', t: { '*': 'Help' }, kids: [] }, { id: 'b2', k: 'cats', root: { k: 'root' } }],
    },
    { id: 'colB', k: 'col', w: 6, kids: [] },
];

const panel = (): Tree => treeOf(storedTree([panelItem(columns())]));

const partOf = (from: Tree, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null);

    return found.part;
};

interface Drawn {
    readonly edits: TreeEdit[];
    readonly selections: (string | null)[];
}

function draw(
    tree: Tree,
    selected: string,
    options: { readonly mayEdit?: boolean; readonly descriptions?: Descriptions } = {}
): Drawn {
    const edits: TreeEdit[] = [];
    const selections: (string | null)[] = [];
    drawInPage(
        <BlockRegion
            part={partOf(tree, selected)}
            descriptions={options.descriptions ?? editorDescriptions()}
            parts={tree.parts}
            onSelect={(partId) => void selections.push(partId)}
            onEdit={options.mayEdit === false ? null : (edit) => void edits.push(edit)}
        />
    );

    return { edits, selections };
}

const group = (name: string): HTMLElement => screen.getByRole('group', { name });

const columnName = (position: number): string => worded('editor.blocks.numbered', 'col', position);

/** The control that adds to what a group holds, which is not one of the groups inside it. */
function adder(holder: HTMLElement): HTMLElement {
    const own = within(holder).getAllByRole('combobox').find((select) => select.closest('[role="group"]') === holder);
    assert.ok(own !== undefined, 'the group offers to add to itself');

    return own;
}

const choose = (select: HTMLElement, value: string): void => void fireEvent.change(select, { target: { value } });

const offered = (select: HTMLElement): readonly string[] =>
    within(select).getAllByRole('option').map((option) => option.getAttribute('value') ?? '').filter((value) => value !== '');

const buttons = (holder: HTMLElement): readonly (string | null)[] =>
    within(holder).getAllByRole('button').map((button) => button.textContent);

const seventh: KindDescription = {
    code: 'video',
    label: 'Video',
    fields: [],
    places: ['column'],
    placeOfChildren: null,
    submenuField: null,
    startingValues: {},
    startingChildren: [],
};

describe('the columns of a panel', () => {
    it('are listed with the blocks each holds, and the screen says tabs hold the same columns', () => {
        draw(panel(), 'it1');

        assert.ok(screen.getByText(worded('editor.blocks.title.panel')));
        assert.ok(screen.getByText(worded('editor.blocks.note.panel')));
        assert.deepEqual(buttons(group(columnName(1))).slice(0, 2), ['Help', worded('editor.blocks.numbered', 'cats', 2)]);
        assert.ok(within(group(columnName(2))).getByText(worded('editor.blocks.empty')));
    });

    it('are added after the ones the panel holds, from the columns the descriptions offer', () => {
        const drawn = draw(panel(), 'it1');
        const select = adder(group('Bags'));

        assert.deepEqual(offered(select), ['col']);
        choose(select, 'col');

        assert.deepEqual(drawn.edits, [{ kind: 'add', insertion: { kind: 'col', parentId: 'it1', index: 2, values: {} } }]);
    });
});

describe('the blocks of a column', () => {
    it('are offered from the kinds the descriptions say stand in a column, a kind added later among them', () => {
        const plain = editorDescriptions();
        const withSeventh: Descriptions = { ...plain, parts: [...plain.parts, seventh] };
        const drawn = draw(panel(), 'colB', { descriptions: withSeventh });
        const select = adder(group(columnName(2)));

        assert.deepEqual(offered(select), ['cats', 'links', 'video']);
        choose(select, 'video');

        assert.deepEqual(drawn.edits, [{ kind: 'add', insertion: { kind: 'video', parentId: 'colB', index: 0, values: {} } }]);
    });

    it('are chosen by their names', () => {
        const drawn = draw(panel(), 'colA');

        fireEvent.click(within(group(columnName(1))).getByRole('button', { name: 'Help' }));

        assert.deepEqual(drawn.selections, ['b1']);
    });
});

describe('a block that is chosen', () => {
    it('moves to the end of another column of its panel, chosen by its number', () => {
        const drawn = draw(panel(), 'b1');
        const select = screen.getByLabelText(worded('editor.blocks.moveTo'));

        assert.deepEqual(offered(select), ['colB']);
        choose(select, 'colB');

        assert.deepEqual(drawn.edits, [{ kind: 'move', move: { partId: 'b1', parentId: 'colB', index: 0 } }]);
    });

    it('is taken out by its button', () => {
        const drawn = draw(panel(), 'b1');

        fireEvent.click(screen.getByRole('button', { name: worded('editor.blocks.remove', 'links') }));

        assert.deepEqual(drawn.edits, [{ kind: 'remove', partId: 'b1' }]);
    });
});

describe('a column that is chosen', () => {
    it('is taken out when it holds nothing', () => {
        const drawn = draw(panel(), 'colB');

        fireEvent.click(screen.getByRole('button', { name: worded('editor.blocks.remove', 'col') }));

        assert.deepEqual(drawn.edits, [{ kind: 'remove', partId: 'colB' }]);
    });

    it('is not taken out while it holds blocks, and says to empty it first', () => {
        draw(panel(), 'colA');

        assert.equal(screen.queryByRole('button', { name: worded('editor.blocks.remove', 'col') }), null);
        assert.ok(screen.getByText(worded('editor.blocks.removeEmptyFirst')));
    });
});

describe('an admin who may not change the menu', () => {
    it('is shown the columns and the blocks, and nothing to add, move or take out', () => {
        const drawn = draw(panel(), 'it1', { mayEdit: false });

        assert.equal(screen.queryAllByRole('combobox').length, 0);
        fireEvent.click(within(group(columnName(1))).getByRole('button', { name: 'Help' }));
        assert.deepEqual(drawn.selections, ['b1']);
        cleanup();
        draw(panel(), 'b1', { mayEdit: false });

        assert.equal(screen.queryByLabelText(worded('editor.blocks.moveTo')), null);
        assert.equal(screen.queryByRole('button', { name: worded('editor.blocks.remove', 'links') }), null);
    });
});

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

    it('adds the block chosen in the column it was chosen in, shows it in the tree and saves it', async () => {
        const editor = drawEditor(shop());
        await editor.read(treeOf(storedTree([panelItem([{ id: 'colA', k: 'col', w: 12, kids: [] }])])));
        const rows = (): readonly HTMLElement[] => screen.queryAllByRole('treeitem');
        assert.equal(rows().length, 2);

        fireEvent.click(rows()[0] ?? document.body);
        await waitFor(() => assert.ok(group(worded('editor.blocks.numbered', 'A column', 1))));
        choose(adder(group(worded('editor.blocks.numbered', 'A column', 1))), 'links');

        // The part's settings stand where the tree was, so the menu is read again on the way back out of them.
        fireEvent.click(screen.getByRole('button', { name: worded('editor.pane.back') }));
        await waitFor(() => assert.equal(rows().length, 3));
        assert.match(rows()[2]?.textContent ?? '', /Links/);
        act(() => editor.time.advance(SAVE_AFTER_MS));
        const saved = editor.saves[0];
        assert.ok(saved !== undefined);
        assert.deepEqual(partOf(saved.tree, 'colA').children.map((child) => child.kind), ['links']);
    });
});
