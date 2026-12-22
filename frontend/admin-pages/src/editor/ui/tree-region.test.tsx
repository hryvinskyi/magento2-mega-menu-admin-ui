/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The menu's tree as a person works it: a part is chosen by a click or a key, collapsed and opened again, picked up
 * with the mouse or with the keyboard and put down in a place the kinds accept, or changed through the menu its row
 * carries. What the region asks of the menu is read from the change it hands over; whether the menu then accepts it
 * is the island's, drawn in `tree-drag.test.tsx`. Which offers a row makes is `row-offers.test.ts`; here each row's
 * menu is asked for its own part, and the keys of the menu are the menu's.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, expandRow } from '../../test/editor-harness.tsx';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';
import { TreeRegion } from './TreeRegion.tsx';
import { hiddenMarking } from './view-as-marking.ts';

afterEach(cleanup);

const titled = (id: string, title: string, sub = 'none', kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined
        ? { id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub }
        : { id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub, kids });

const threeItems = (): Tree => treeOf(storedTree([titled('a', 'Bags'), titled('b', 'Sale'), titled('c', 'Shoes')]));

const withPanel = (): Tree => treeOf(storedTree([
    titled('a', 'Bags', 'mega', [{ id: 'col', k: 'col', w: 12, kids: [{ id: 'block', k: 'links', kids: [] }] }]),
    titled('b', 'Sale'),
    titled('c', 'Shoes'),
]));

interface Drawn {
    readonly edits: TreeEdit[];
    readonly selections: (string | null)[];
    /** How many times the way to add to the menu was asked for. */
    readonly openings: string[];
}

function draw(
    tree: Tree,
    options: { readonly selected?: string | null; readonly previewed?: string | null; readonly mayEdit?: boolean } = {}
): Drawn {
    const edits: TreeEdit[] = [];
    const selections: (string | null)[] = [];
    const openings: string[] = [];
    const mayEdit = options.mayEdit !== false;
    drawInPage(
        <TreeRegion
            tree={tree}
            descriptions={editorDescriptions()}
            selected={options.selected ?? null}
            previewed={options.previewed ?? null}
            onSelect={(partId) => void selections.push(partId)}
            onAdd={mayEdit ? () => void openings.push('asked') : null}
            onEdit={mayEdit ? (edit) => void edits.push(edit) : null}
        />
    );

    return { edits, selections, openings };
}

const row = (title: string): HTMLElement => screen.getByRole('treeitem', { name: new RegExp(title) });

/** A row by the part it draws, for parts whose names are the same as a neighbour's. */
const rowOfPart = (partId: string): HTMLElement => {
    const found = document.querySelector<HTMLElement>(`[role="treeitem"][data-part-id="${partId}"]`);
    if (found === null) {
        throw new Error(`No row is drawn for ${partId}`);
    }

    return found;
};

const slot = (parentId: string | null, index: number): HTMLElement => {
    const found = document.querySelector<HTMLElement>(`[data-slot-parent="${parentId ?? ''}"][data-slot-index="${String(index)}"]`);
    if (found === null) {
        throw new Error(`No place ${String(index)} of ${parentId ?? 'the bar'} is drawn`);
    }

    return found;
};

const said = (): string => screen.getByRole('status').textContent ?? '';

const key = (element: HTMLElement, name: string): void => void fireEvent.keyDown(element, { key: name });

describe('choosing a part', () => {
    it('is a click on its row', () => {
        const drawn = draw(threeItems());

        fireEvent.click(row('Sale'));

        assert.deepEqual(drawn.selections, ['b']);
    });

    it('is Enter on its row', () => {
        const drawn = draw(threeItems());

        key(row('Shoes'), 'Enter');

        assert.deepEqual(drawn.selections, ['c']);
    });

    it('is brought into view, so that a part chosen anywhere else is never left off the screen', () => {
        const brought: string[] = [];
        const scrollIntoView = Element.prototype.scrollIntoView;
        Element.prototype.scrollIntoView = function (this: Element): void {
            brought.push(this.getAttribute('data-part-id') ?? '');
        };
        try {
            draw(threeItems(), { selected: 'c' });
        } finally {
            Element.prototype.scrollIntoView = scrollIntoView;
        }

        assert.deepEqual(brought, ['c']);
    });

    it('is marked on its row, and so is the part the preview shows', () => {
        draw(threeItems(), { selected: 'b', previewed: 'c' });

        assert.equal(row('Sale').getAttribute('aria-selected'), 'true');
        assert.equal(row('Bags').getAttribute('aria-selected'), 'false');
        assert.equal(row('Shoes').getAttribute('aria-current'), 'true');
        assert.equal(row('Sale').getAttribute('aria-current'), null);
    });
});

describe('a part something stands inside', () => {
    it('is drawn without what it holds once its row’s control collapses it, and with it again after', () => {
        const drawn = draw(withPanel());

        assert.equal(screen.getAllByRole('treeitem').length, 4);
        assert.equal(rowOfPart('col').getAttribute('aria-expanded'), 'false');
        expandRow('col');
        assert.equal(screen.getAllByRole('treeitem').length, 5);
        fireEvent.click(screen.getByRole('button', { name: /editor\.tree\.collapse Bags/ }));

        assert.equal(screen.getAllByRole('treeitem').length, 3, 'the column and the block are off the screen');
        assert.equal(row('Bags').getAttribute('aria-expanded'), 'false');

        fireEvent.click(screen.getByRole('button', { name: /editor\.tree\.expand Bags/ }));

        assert.equal(screen.getAllByRole('treeitem').length, 5);
        assert.deepEqual(drawn.edits, [], 'and collapsing a part asks nothing of the menu: it is the screen’s own');
        assert.ok(
            screen.queryByRole('button', { name: /editor\.tree\.(collapse|expand) Sale/ }) === null,
            'while an item that holds nothing carries no such control, having nothing to collapse'
        );
    });
});

describe('a row’s menu', () => {
    const more = (name: string): HTMLElement =>
        screen.getByRole('button', { name: new RegExp(`editor\\.tree\\.menu\\.open ${name}`) });
    const offer = (what: string): HTMLElement =>
        screen.getByRole('menuitem', { name: new RegExp(`editor\\.tree\\.menu\\.${what}`) });

    it('hands the menu the one change the offer stands for', () => {
        const drawn = draw(threeItems());

        fireEvent.click(more('Shoes'));
        fireEvent.click(offer('moveUp'));

        assert.deepEqual(drawn.edits, [{ kind: 'move', move: { partId: 'c', parentId: null, index: 1 } }]);
    });

    it('offers each row what that row’s part accepts, and not what another’s does', () => {
        draw(withPanel());

        fireEvent.click(within(rowOfPart('col')).getByRole('button', { name: /editor\.tree\.menu\.open/ }));

        assert.ok(
            screen.queryByRole('menuitem', { name: /editor\.tree\.menu\.addBlock/ }) !== null,
            'blocks stand in a column, so its row offers to add one'
        );
        assert.ok(
            screen.queryByRole('menuitem', { name: /editor\.tree\.menu\.addColumn/ }) === null,
            'and a column holds no column, which is what a row of the panel offers'
        );
    });

    it('draws an offer the menu would refuse as one nobody can take, and asks nothing when it is pressed', () => {
        const drawn = draw(threeItems());

        fireEvent.click(more('Bags'));

        assert.ok(offer('moveUp').hasAttribute('disabled'), 'the row at the first place cannot be moved up');
        fireEvent.click(offer('moveUp'));

        assert.deepEqual(drawn.edits, [], 'and pressing it asks nothing of the menu');
    });

    it('is walked by its own keys, and leaves the keyboard on the row it belongs to when it closes', () => {
        draw(threeItems());
        const shoes = row('Shoes');

        fireEvent.click(more('Shoes'));
        const offers = screen.getAllByRole('menuitem').filter((one) => !one.hasAttribute('disabled'));
        const first = offers[0];
        const second = offers[1];
        assert.ok(first !== undefined && second !== undefined);
        assert.ok(document.activeElement === first, 'the keys are in the menu once it is open');

        fireEvent.keyDown(first, { key: 'ArrowDown' });
        assert.ok(document.activeElement === second, 'the arrows walk the menu, not the rows of the tree');

        fireEvent.keyDown(second, { key: 'Escape' });
        assert.ok(document.activeElement === shoes, 'and the row has the keys back once the menu is closed');
    });
});

describe('a part picked up with the mouse', () => {
    it('is put down at the place it is dropped on, which the menu is asked for', async () => {
        const drawn = draw(threeItems());

        fireEvent.dragStart(row('Shoes'));
        await waitFor(() => assert.ok(slot(null, 0)));
        fireEvent.dragOver(slot(null, 0));
        fireEvent.drop(slot(null, 0));

        assert.deepEqual(drawn.edits, [{ kind: 'move', move: { partId: 'c', parentId: null, index: 0 } }]);
        await waitFor(() => assert.equal(document.querySelector('[data-slot-index]'), null, 'the places are gone once it is down'));
    });

    it('is put down nowhere when it is let go away from every place', async () => {
        const drawn = draw(threeItems());

        fireEvent.dragStart(row('Shoes'));
        await waitFor(() => assert.ok(slot(null, 0)));
        fireEvent.dragEnd(row('Shoes'));

        assert.deepEqual(drawn.edits, []);
        await waitFor(() => assert.equal(document.querySelector('[data-slot-index]'), null));
    });

    it('is handed to the menu even where the kinds refuse it, so that the menu says why', async () => {
        const drawn = draw(withPanel());
        expandRow('col');

        fireEvent.dragStart(rowOfPart('block'));
        await waitFor(() => assert.ok(slot(null, 0)));
        fireEvent.drop(slot(null, 0));

        assert.deepEqual(drawn.edits, [{ kind: 'move', move: { partId: 'block', parentId: null, index: 0 } }]);
    });
});

describe('a part that an admin may only look at', () => {
    it('cannot be picked up, and the keys that would pick it up choose it', async () => {
        const drawn = draw(threeItems(), { mayEdit: false });

        assert.notEqual(row('Sale').getAttribute('draggable'), 'true');
        fireEvent.dragStart(row('Sale'));
        await new Promise((resolve) => setTimeout(resolve, 10));
        key(row('Sale'), ' ');

        assert.deepEqual(drawn.selections, ['b']);
        assert.deepEqual(drawn.edits, []);
        assert.ok(document.querySelector('[data-slot-index]') === null);
        assert.ok(
            screen.queryByRole('button', { name: editorWording('editor.add.open') }) === null,
            'and the head of the tree offers them no way to add to the menu'
        );
        assert.ok(
            screen.queryByRole('button', { name: /editor\.tree\.menu\.open/ }) === null,
            'nor does a row carry a menu, every offer of which would change the menu'
        );
    });
});

describe('the keyboard', () => {
    it('is one stop of the Tab key, and the arrows reach every row of the tree in turn', () => {
        draw(withPanel());
        expandRow('col');

        const rows = screen.getAllByRole('treeitem');
        const stops = rows.filter((element) => element.tabIndex === 0);
        assert.equal(stops.length, 1, 'one row takes the Tab key');
        const first = stops[0];
        assert.ok(first);
        first.focus();
        const visited: Element[] = [first];
        for (let step = 1; step < rows.length; step += 1) {
            const current = document.activeElement;
            assert.ok(current instanceof HTMLElement);
            key(current, 'ArrowDown');
            assert.ok(document.activeElement);
            visited.push(document.activeElement);
        }

        assert.ok(visited.every((item, index) => item === rows[index]), 'the arrows visit the rows in tree order');
        assert.equal(rows.length, 5, 'the column and the block inside the panel are rows too');
    });

    it('picks a part up, moves it between the places the kinds accept, and puts it down', () => {
        const drawn = draw(withPanel());
        const shoes = row('Shoes');
        shoes.focus();

        key(shoes, ' ');
        assert.match(said(), /editor\.tree\.carry\.picked Shoes 3 3/, 'it says what it picked up, and where it stands');
        key(shoes, 'ArrowUp');
        assert.match(said(), /editor\.tree\.carry\.over 2 3/, 'the place before Sale; the panel’s own places are refused and skipped');
        key(shoes, 'ArrowUp');
        assert.match(said(), /editor\.tree\.carry\.over 1 3/);
        key(shoes, ' ');

        assert.deepEqual(drawn.edits, [{ kind: 'move', move: { partId: 'c', parentId: null, index: 0 } }]);
        assert.match(said(), /editor\.tree\.carry\.dropped Shoes 1 3/);
    });

    it('puts the part back where it was on Escape, and says so', () => {
        const drawn = draw(withPanel());
        const shoes = row('Shoes');
        shoes.focus();

        key(shoes, ' ');
        key(shoes, 'ArrowUp');
        key(shoes, 'Escape');

        assert.deepEqual(drawn.edits, []);
        assert.match(said(), /editor\.tree\.carry\.kept Shoes/);
        assert.equal(document.querySelector('[data-slot-index]'), null);
    });

    it('lets go of a picked-up part when focus leaves the tree', () => {
        const drawn = draw(withPanel());
        const shoes = row('Shoes');
        shoes.focus();

        key(shoes, ' ');
        fireEvent.focusOut(shoes, { relatedTarget: document.body });
        key(shoes, ' ');

        assert.deepEqual(drawn.edits, [], 'nothing was put down');
    });

    it('puts a part down in its own place as no change at all', () => {
        const drawn = draw(threeItems());
        const sale = row('Sale');
        sale.focus();

        key(sale, ' ');
        key(sale, ' ');

        assert.match(said(), /editor\.tree\.carry\.kept Sale/);
        assert.deepEqual(drawn.edits, [], 'the menu is not asked to move it nowhere');
    });
});

describe('the marks a screen puts on a part', () => {
    it('are drawn on the part’s own row in the order they are handed in, each named for whoever cannot see it', () => {
        drawInPage(
            <TreeRegion
                tree={threeItems()}
                descriptions={editorDescriptions()}
                selected={null}
                onSelect={() => undefined}
                onAdd={null}
                onEdit={null}
                marks={[
                    (part) => (part.id === 'b' ? [{ icon: 'rule', label: 'Shown only to wholesale', tone: 'accent' }] : []),
                    (part) => (part.id === 'b' ? [{ icon: 'style', label: 'Has its own design', tone: 'accent' }] : []),
                ]}
            />
        );

        const marks = [...row('Sale').querySelectorAll('[role="img"]')].map((mark) => mark.getAttribute('aria-label'));
        assert.deepEqual(marks, ['Shown only to wholesale', 'Has its own design']);
        assert.equal(row('Bags').querySelectorAll('[role="img"]').length, 0, 'a part no marking names carries none');
    });
});

describe('the parts the preview left out for the visit looked at', () => {
    it('carry the mark that says so and a muted title, while the parts it shows carry neither', () => {
        drawInPage(
            <TreeRegion
                tree={threeItems()}
                descriptions={editorDescriptions()}
                selected={null}
                onSelect={() => undefined}
                onAdd={null}
                onEdit={null}
                marks={[hiddenMarking(new Set(['b']), 'Not shown for this “View as”')]}
            />
        );

        const marks = [...row('Sale').querySelectorAll('[role="img"]')].map((mark) => mark.getAttribute('aria-label'));
        assert.deepEqual(marks, ['Not shown for this “View as”']);
        assert.equal(row('Sale').getAttribute('data-muted'), 'true');
        assert.equal(row('Bags').getAttribute('data-muted'), null);
        assert.equal(row('Bags').querySelectorAll('[role="img"]').length, 0);
    });
});
