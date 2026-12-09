/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane a person adds to the menu with: the search over what the shop has, what each result says about itself,
 * and the three things no search of a shop can find — an address of one's own, a title that leads nowhere, and the
 * subcategories of a category.
 *
 * What the pane asks for is put through the menu's own model here, so each case shows the menu as it would stand
 * after the change rather than only the change that was asked for.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import { fakeTime, type FakeTime } from '../../test/fake-time.ts';
import { SEARCH_AFTER_MS } from '../application/adding.ts';
import type { FoundPage, FoundThing, ThingSearching } from '../application/ports.ts';
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import type { Part, Tree } from '../domain/tree.ts';
import { AddPane } from './AddPane.tsx';

afterEach(cleanup);

const STORE_VIEW = 2;

/** A phrase as the tests word it, with the values it is given filled in. */
const worded = (key: string, ...values: readonly (string | number)[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, String(value)), editorWording(key));

const CATEGORY: StoredObject = { k: 'cat', id: 12 };
const PAGE: StoredObject = { k: 'cms', id: 'contact' };

const bags: FoundThing = { kind: 'cat', label: 'A category', reference: CATEGORY, name: 'Bags', path: 'Women' };
const contact: FoundThing = { kind: 'cms', label: 'A page', reference: PAGE, name: 'Contact us', path: 'contact' };

const item = (id: string, link: StoredValue = { k: 'none' }): StoredValue => ({ id, k: 'item', link, sub: 'none' });

const bar = (...kids: readonly StoredValue[]): Tree => treeOf(storedTree(kids));

interface Asked {
    readonly words: string;
    readonly storeId: number;
    readonly page: number;
}

interface Drawn {
    readonly tree: Tree;
    readonly edits: TreeEdit[];
    readonly asked: Asked[];
    readonly time: FakeTime;
    /** Types words into the search and lets the wait and the answer through. */
    search(words: string, answer?: FoundPage): Promise<void>;
    /** Lets the answer of the search on its way reach the screen. */
    answer(answer: FoundPage): Promise<void>;
    /** The menu as it stands once the model has made the one change the pane asked for. */
    changed(): Tree;
}

const settled = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

const found = (things: readonly FoundThing[], more = false): FoundPage => ({ things, more });

function draw(tree: Tree, into: string | null = null): Drawn {
    const descriptions = editorDescriptions();
    const edits: TreeEdit[] = [];
    const asked: Asked[] = [];
    const answers: ((page: FoundPage) => void)[] = [];
    const searching: ThingSearching = {
        find: (words: string, storeId: number, page: number): Promise<FoundPage> => {
            asked.push({ words, storeId, page });

            return new Promise<FoundPage>((resolve) => void answers.push(resolve));
        },
    };
    const time = fakeTime();
    const logger: Logger = { error: (): void => undefined };
    drawInPage(
        <AddPane
            tree={tree}
            descriptions={descriptions}
            into={into}
            storeId={STORE_VIEW}
            searching={searching}
            timers={time.timers}
            onAdd={(edit) => void edits.push(edit)}
            onBack={() => undefined}
            logger={logger}
        />
    );

    const answer = async (page: FoundPage): Promise<void> => {
        const next = answers.shift();
        assert.ok(next !== undefined, 'a search is on its way');
        next(page);
        await settled();
    };

    return {
        tree,
        edits,
        asked,
        time,
        answer,
        async search(words: string, page: FoundPage = found([bags])): Promise<void> {
            fireEvent.input(screen.getByRole('searchbox'), { target: { value: words } });
            time.advance(SEARCH_AFTER_MS);
            await answer(page);
        },
        changed(): Tree {
            assert.ok(edits.length === 1, `one change was asked for, not ${String(edits.length)}`);
            const edit = edits[0];
            assert.ok(edit !== undefined);
            const change = applyEdit(tree, descriptions, edit);
            assert.ok(change.ok, 'the model accepted the change the pane asked for');

            return change.tree;
        },
    };
}

/** The part standing last in the bar. */
function lastInBar(tree: Tree): Part {
    const part = tree.parts[tree.parts.length - 1];
    assert.ok(part !== undefined, 'the bar holds a part');

    return part;
}

const result = (name: string): HTMLElement => {
    const heading = screen.getByText(name);
    const row = heading.closest('li');
    assert.ok(row !== null, `${name} is a result of the search`);

    return row;
};

describe('the search over what the shop has', () => {
    it('asks for the words typed, in the store view the pane was given', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.search('bag');

        assert.deepEqual(drawn.asked, [{ words: 'bag', storeId: STORE_VIEW, page: 1 }]);
    });

    it('shows each thing with what it is and what tells it from another of the same name', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.search('bag', found([bags, contact]));

        assert.ok(within(result('Bags')).getByText('A category'));
        assert.ok(within(result('Bags')).getByText('Women'));
        assert.ok(within(result('Contact us')).getByText('A page'));
    });

    it('says nothing was found when the shop has nothing of that name', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.search('bag', found([]));

        assert.ok(screen.getByText(worded('editor.add.search.none')));
    });

    it('asks for the next page when more are offered, and keeps what is already shown', async () => {
        const drawn = draw(bar(item('one')));
        await drawn.search('bag', found([bags], true));

        fireEvent.click(screen.getByRole('button', { name: worded('editor.add.search.more') }));
        await drawn.answer(found([contact]));

        assert.deepEqual(drawn.asked.map((one) => one.page), [1, 2]);
        assert.ok(screen.getByText('Bags'));
        assert.ok(screen.getByText('Contact us'));
    });
});

describe('a thing the menu already leads to', () => {
    it('says so in the result', async () => {
        const drawn = draw(bar(item('one', CATEGORY)));

        await drawn.search('bag', found([bags, contact]));

        assert.ok(within(result('Bags')).getByText(worded('editor.add.inMenu')));
        assert.ok(within(result('Contact us')).queryByText(worded('editor.add.inMenu')) === null);
    });
});

describe('adding a thing the search found', () => {
    const cases: readonly { readonly name: string; readonly thing: FoundThing; readonly reference: StoredObject }[] = [
        { name: 'a category', thing: bags, reference: CATEGORY },
        { name: 'a page of the shop', thing: contact, reference: PAGE },
    ];

    for (const one of cases) {
        it(`puts an item linking to ${one.name} last in the bar`, async () => {
            const drawn = draw(bar(item('one'), item('two')));
            await drawn.search('any', found([one.thing]));

            fireEvent.click(within(result(one.thing.name)).getByRole('button', {
                name: worded('editor.add.way', 'item'),
            }));

            const last = lastInBar(drawn.changed());
            assert.ok(last.kind === 'item');
            assert.deepEqual(last.values['link'], one.reference);
            assert.ok(drawn.changed().parts.length === 3);
        });
    }

    it('puts a category group over the category when that is the way chosen', async () => {
        const drawn = draw(bar(item('one')));
        await drawn.search('bag', found([bags]));

        fireEvent.click(within(result('Bags')).getByRole('button', { name: worded('editor.add.way', 'cats') }));

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'cats');
        assert.deepEqual(last.values['root'], CATEGORY);
    });

    it('offers no way the menu would refuse', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.search('bag', found([contact]));

        assert.deepEqual(
            within(result('Contact us')).getAllByRole('button').map((button) => button.textContent),
            [worded('editor.add.way', 'item')]
        );
    });
});

describe('the part the pane adds into', () => {
    /** A bar of one item opening a panel of one column, which holds nothing yet. */
    const withPanel = (): Tree => treeOf(storedTree([{
        id: 'one',
        k: 'item',
        link: { k: 'none' },
        sub: 'mega',
        kids: [{ id: 'col', k: 'col', w: 12, kids: [] }],
    }]));

    it('is said in the head of the pane', () => {
        draw(withPanel(), 'col');

        assert.ok(screen.getByRole('heading', { name: worded('editor.add.under', 'col') }));
    });

    it('is the bar when the pane adds into no part of the menu', () => {
        draw(bar(item('one')));

        assert.ok(screen.getByRole('heading', { name: worded('editor.add.title') }));
    });

    it('is offered only the kinds that stand inside it, and holds what is added', async () => {
        const drawn = draw(withPanel(), 'col');
        await drawn.search('bag', found([bags]));

        assert.deepEqual(
            within(result('Bags')).getAllByRole('button').map((button) => button.textContent),
            [worded('editor.add.way', 'cats')],
            'a group of subcategories stands in a column; an item of the bar does not'
        );
        fireEvent.click(within(result('Bags')).getByRole('button', { name: worded('editor.add.way', 'cats') }));

        const changed = drawn.changed();
        const column = changed.parts[0]?.children[0];
        assert.ok(column !== undefined && column.id === 'col', 'the column is where it was');
        assert.deepEqual(column.children.map((one) => one.kind), ['cats'], 'and the group stands inside it');
        assert.equal(changed.parts.length, 1, 'nothing was put at the end of the bar');
    });

    it('holds the kinds that stand inside it and lead nowhere of the shop, each added as it is pressed', () => {
        const drawn = draw(withPanel(), 'col');

        const own = screen.getByRole('group', { name: worded('editor.add.kinds.title') });
        assert.deepEqual(
            within(own).getAllByRole('button').map((button) => button.textContent),
            [worded('editor.add.kinds.add', 'links')],
            'a block of links leads nowhere, so nothing is searched for to add one; a group leads by a category'
        );
        fireEvent.click(within(own).getByRole('button', { name: worded('editor.add.kinds.add', 'links') }));

        const column = drawn.changed().parts[0]?.children[0];
        assert.deepEqual(column?.children.map((one) => one.kind), ['links'], 'and it stands inside the column');
    });

    it('holds no such kinds where everything that stands inside it leads by something of the shop', () => {
        draw(bar(item('one')));

        assert.ok(screen.queryByRole('group', { name: worded('editor.add.kinds.title') }) === null);
    });

    it('offers nothing for a thing nothing inside it accepts, rather than a place elsewhere in the menu', async () => {
        const drawn = draw(withPanel(), 'col');

        await drawn.search('contact', found([contact]));

        assert.ok(within(result('Contact us')).getByText(worded('editor.add.nowhere')));
        assert.equal(within(result('Contact us')).queryAllByRole('button').length, 0, 'and no way to add it');
    });
});

describe('what no search can find', () => {
    /** Types a title and the fields of the kind of reference chosen by hand, then adds it. */
    const byHand = (kind: string, fields: Readonly<Record<string, string>> = {}, title = 'Our sale'): void => {
        const form = screen.getByRole('group', { name: worded('editor.add.own.title') });
        fireEvent.input(within(form).getByLabelText('t'), { target: { value: title } });
        fireEvent.change(within(form).getByLabelText('link'), { target: { value: kind } });
        for (const [name, value] of Object.entries(fields)) {
            fireEvent.input(within(form).getByLabelText(name), { target: { value } });
        }
        fireEvent.click(within(form).getByRole('button', { name: worded('editor.add.own.add') }));
    };

    it('holds an address of one\'s own, which becomes an item with that title', () => {
        const drawn = draw(bar(item('one')));

        byHand('url', { u: '/sale' });

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'item');
        assert.deepEqual(last.values['link'], { k: 'url', u: '/sale' });
        assert.deepEqual(last.values['t'], { '*': 'Our sale' });
    });

    it('holds a title that leads nowhere, which becomes an item with no link', () => {
        const drawn = draw(bar(item('one')));

        byHand('none', {}, 'Shop');

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'item');
        assert.deepEqual(last.values['link'], { k: 'none' });
        assert.deepEqual(last.values['t'], { '*': 'Shop' });
    });

    it('is not offered until everything it needs is filled in', () => {
        draw(bar(item('one')));
        const form = screen.getByRole('group', { name: worded('editor.add.own.title') });

        fireEvent.change(within(form).getByLabelText('link'), { target: { value: 'url' } });

        assert.ok(within(form).getByRole('button', { name: worded('editor.add.own.add') }).hasAttribute('disabled'));
    });
});
