/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane a person adds to the menu with: what the shop has to link to, listed before anything is typed, the things
 * of one's own that no list of the shop holds, and a search once words are typed. One press on a row adds it and
 * leaves the pane.
 *
 * What the pane asks for is put through the menu's own model here, so each case shows the menu as it would stand
 * after the change rather than only the change that was asked for.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import { fakeTime, type FakeTime } from '../../test/fake-time.ts';
import { SEARCH_AFTER_MS } from '../application/adding.ts';
import type { CatalogueListing, FoundPage, FoundThing, ThingSearching } from '../application/ports.ts';
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import type { Part, Tree } from '../domain/tree.ts';
import { AddPane } from './AddPane.tsx';
import { CatalogueProvider } from './CatalogueProvider.tsx';

afterEach(cleanup);

const { t, tn } = testPage().translator;

const STORE_VIEW = 2;

const CATEGORY: StoredObject = { k: 'cat', id: 12 };
const PAGE: StoredObject = { k: 'cms', id: 'contact' };

const catalogue: Catalogue = {
    categories: [
        { id: 12, parentId: 2, level: 1, name: 'Bags', products: 0, active: true, ownName: false, tabEligible: true, included: true },
        { id: 13, parentId: 12, level: 2, name: 'Satchels', products: 20, active: true, ownName: false, tabEligible: true, included: true },
        { id: 14, parentId: 2, level: 1, name: 'Hats', products: 3, active: false, ownName: false, tabEligible: false, included: true },
    ],
    pages: [{ identifier: 'contact', title: 'Contact us', active: true }],
};

const bags: FoundThing = { kind: 'cat', label: 'A category', reference: CATEGORY, name: 'Bags', path: 'Women' };
const contact: FoundThing = { kind: 'cms', label: 'A page', reference: PAGE, name: 'Contact us', path: 'contact' };

const item = (id: string, link: StoredValue = { k: 'none' }, sub = 'none', kids?: readonly StoredValue[]): StoredValue =>
    (kids === undefined ? { id, k: 'item', link, sub } : { id, k: 'item', link, sub, kids });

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
    /** The store views the catalogue was asked for. */
    readonly listed: number[];
    /** How many times the pane asked to be left. */
    readonly lefts: () => number;
    readonly time: FakeTime;
    /** Types words into the search and lets the wait and the answer through. */
    search(words: string, answer?: FoundPage): Promise<void>;
    answerSearch(answer: FoundPage): Promise<void>;
    /** Answers the listing of the catalogue. */
    listing(answer: Catalogue | Error): Promise<void>;
    /** The menu as it stands once the model has made the one change the pane asked for. */
    changed(): Tree;
}

const settled = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

const found = (things: readonly FoundThing[], more = false): FoundPage => ({ things, more });

interface Options {
    readonly into?: string | null;
    /** Whether the shop can list its catalogue. */
    readonly catalogued?: boolean;
}

function draw(tree: Tree, options: Options = {}): Drawn {
    const descriptions = editorDescriptions();
    const edits: TreeEdit[] = [];
    const asked: Asked[] = [];
    const listed: number[] = [];
    const answers: ((page: FoundPage) => void)[] = [];
    const listings: { resolve(answer: Catalogue): void; reject(error: Error): void }[] = [];
    let left = 0;
    const searching: ThingSearching = {
        find: (words: string, storeId: number, page: number): Promise<FoundPage> => {
            asked.push({ words, storeId, page });

            return new Promise<FoundPage>((resolve) => void answers.push(resolve));
        },
    };
    const listing: CatalogueListing = {
        of: (storeId: number): Promise<Catalogue> => {
            listed.push(storeId);

            return new Promise<Catalogue>((resolve, reject) => void listings.push({ resolve, reject }));
        },
    };
    const time = fakeTime();
    const logger: Logger = { error: (): void => undefined };
    drawInPage(
        <CatalogueProvider listing={options.catalogued === false ? null : listing} storeId={STORE_VIEW} logger={logger}>
            <AddPane
                tree={tree}
                descriptions={descriptions}
                into={options.into ?? null}
                storeId={STORE_VIEW}
                searching={searching}
                timers={time.timers}
                onAdd={(edit) => void edits.push(edit)}
                onBack={() => void (left += 1)}
                logger={logger}
            />
        </CatalogueProvider>
    );

    const answerSearch = async (page: FoundPage): Promise<void> => {
        const next = answers.shift();
        assert.ok(next !== undefined, 'a search is on its way');
        next(page);
        await settled();
    };

    return {
        tree,
        edits,
        asked,
        listed,
        lefts: () => left,
        time,
        answerSearch,
        async search(words: string, page: FoundPage = found([bags])): Promise<void> {
            fireEvent.input(screen.getByRole('searchbox', { name: t('editor.add.search.label') }), { target: { value: words } });
            time.advance(SEARCH_AFTER_MS);
            await answerSearch(page);
        },
        async listing(answer: Catalogue | Error): Promise<void> {
            const next = listings.shift();
            assert.ok(next !== undefined, 'the catalogue is being listed');
            if (answer instanceof Error) {
                next.reject(answer);
            } else {
                next.resolve(answer);
            }
            await settled();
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

const group = (key: string): HTMLElement => screen.getByRole('group', { name: t(key) });

/** The row that adds the thing called `label`; the rows of a list are told apart by what they add, not by what they say. */
function row(label: string, among: HTMLElement | null = null): HTMLElement {
    const found = (among === null ? screen : within(among)).getAllByRole('button')
        .find((button) => button.querySelector('[data-row-label]')?.textContent === label);
    assert.ok(found !== undefined, `a row adds ${label}`);

    return found;
}

const rowsOf = (among: HTMLElement): readonly (string | null)[] =>
    within(among).getAllByRole('button').map((button) => button.querySelector('[data-row-label]')?.textContent ?? null);

describe('what the shop has, listed before anything is typed', () => {
    it('is asked for in the store view the pane was given, and waited for', () => {
        const drawn = draw(bar(item('one')));

        assert.deepEqual(drawn.listed, [STORE_VIEW]);
        assert.ok(screen.getByText(t('editor.add.catalogue.loading')));
    });

    it('is every category by the way down to it, then every page, each under its own heading', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.listing(catalogue);

        assert.deepEqual(rowsOf(group('editor.add.group.categories')), ['Bags', 'Bags › Satchels', 'Hats']);
        assert.deepEqual(rowsOf(group('editor.add.group.pages')), ['Contact us']);
    });

    it('says how many products a category lists, that the bar already leads to it, or that it is switched off', async () => {
        const drawn = draw(bar(item('one', CATEGORY)));

        await drawn.listing(catalogue);

        const categories = group('editor.add.group.categories');
        assert.ok(within(row('Bags', categories)).getByText(t('editor.add.tag.inBar')));
        assert.ok(within(row('Bags › Satchels', categories)).getByText(tn('editor.form.reference.products', 20)));
        assert.ok(within(row('Hats', categories)).getByText(t('editor.add.tag.off')));
    });

    it('says how many products a category of the bar lists when it is added under a part, where the bar is not asked', async () => {
        const drawn = draw(bar(item('one', CATEGORY), item('two', { k: 'none' }, 'drop', [])), { into: 'two' });

        await drawn.listing(catalogue);

        assert.ok(within(row('Bags', group('editor.add.group.categories'))).getByText(tn('editor.form.reference.products', 0)));
    });

    it('names a page by its address under the shop', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.listing(catalogue);

        assert.ok(within(row('Contact us', group('editor.add.group.pages'))).getByText('/contact'));
    });

    it('says it could not be listed, and leaves what no list holds to be added', async () => {
        const drawn = draw(bar(item('one')));

        await drawn.listing(new Error('down'));

        assert.ok(screen.getByText(t('editor.add.catalogue.failed')));
        assert.ok(group('editor.add.group.own'));
    });

    it('is not asked for where the shop cannot list it, and then offers only what no list holds', () => {
        const drawn = draw(bar(item('one')), { catalogued: false });

        assert.deepEqual(drawn.listed, []);
        assert.ok(group('editor.add.group.own'));
        assert.equal(screen.queryByText(t('editor.add.catalogue.loading')), null);
    });
});

describe('adding a category or a page from the list', () => {
    const cases: readonly { readonly name: string; readonly row: string; readonly reference: StoredObject }[] = [
        { name: 'a category', row: 'Bags › Satchels', reference: { k: 'cat', id: 13 } },
        { name: 'a page of the shop', row: 'Contact us', reference: PAGE },
    ];

    for (const one of cases) {
        it(`puts an item linking to ${one.name} last in the bar and leaves the pane`, async () => {
            const drawn = draw(bar(item('one'), item('two')));
            await drawn.listing(catalogue);

            fireEvent.click(row(one.row));

            const last = lastInBar(drawn.changed());
            assert.ok(last.kind === 'item');
            assert.deepEqual(last.values['link'], one.reference);
            assert.ok(drawn.changed().parts.length === 3);
            assert.equal(drawn.lefts(), 1, 'one press added it and left the pane');
        });
    }

    it('adds into the part the pane was opened on, which holds it, rather than at the end of the bar', async () => {
        const drawn = draw(bar(item('one', { k: 'none' }, 'drop', [])), { into: 'one' });
        await drawn.listing(catalogue);

        fireEvent.click(row('Bags › Satchels'));

        const changed = drawn.changed();
        assert.equal(changed.parts.length, 1, 'nothing was put at the end of the bar');
        assert.deepEqual(changed.parts[0]?.children.map((one) => one.kind), ['item']);
    });
});

describe('what no list of the shop holds', () => {
    it('is an address, a title that leads nowhere and a group of subcategories, each with what it is', async () => {
        const drawn = draw(bar(item('one')));
        await drawn.listing(catalogue);

        const own = group('editor.add.group.own');
        assert.deepEqual(rowsOf(own), [t('editor.add.row.address'), t('editor.add.row.title'), t('editor.add.row.group')]);
        assert.ok(within(own).getByText(t('editor.add.row.address.about')));
        assert.ok(within(own).getByText(t('editor.add.row.title.about')));
        assert.ok(within(own).getByText(t('editor.add.row.group.about')));
    });

    it('adds an address as an item with the start of one to finish, titled so it can be told from another', () => {
        const drawn = draw(bar(item('one')), { catalogued: false });

        fireEvent.click(row(t('editor.add.row.address')));

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'item');
        assert.deepEqual(last.values['link'], { k: 'url', u: 'https://' });
        assert.deepEqual(last.values['t'], { '*': t('editor.add.row.address.start') });
        assert.equal(drawn.lefts(), 1);
    });

    it('adds a title that leads nowhere as an item that opens a dropdown', () => {
        const drawn = draw(bar(item('one')), { catalogued: false });

        fireEvent.click(row(t('editor.add.row.title')));

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'item');
        assert.deepEqual(last.values['link'], { k: 'none' });
        assert.deepEqual(last.values['t'], { '*': t('editor.add.row.title.start') });
        assert.equal(last.values['sub'], 'drop');
    });

    it('adds a group of subcategories over the top of the catalogue', () => {
        const drawn = draw(bar(item('one')), { catalogued: false });

        fireEvent.click(row(t('editor.add.row.group')));

        assert.equal(lastInBar(drawn.changed()).kind, 'cats');
    });

    it('is not offered a title that leads nowhere under another item, where it would open nothing', () => {
        draw(bar(item('one', { k: 'none' }, 'drop', [])), { into: 'one', catalogued: false });

        assert.deepEqual(rowsOf(group('editor.add.group.own')), [t('editor.add.row.address'), t('editor.add.row.group')]);
    });
});

describe('the search over what the shop has', () => {
    const type = (words: string): void => {
        fireEvent.input(screen.getByRole('searchbox', { name: t('editor.add.search.label') }), { target: { value: words } });
    };

    it('leaves the categories and the pages under their headings, those whose name or way down holds the words', async () => {
        const drawn = draw(bar(item('one')));
        await drawn.listing(catalogue);

        type(' bAGS ');

        const categories = group('editor.add.group.categories');
        assert.deepEqual(rowsOf(categories), ['Bags', 'Bags › Satchels']);
        assert.ok(within(row('Bags › Satchels', categories)).getByText(tn('editor.form.reference.products', 20)));
        assert.equal(screen.queryByRole('group', { name: t('editor.add.group.pages') }), null);
        assert.equal(screen.queryByRole('group', { name: t('editor.add.group.own') }), null);

        type('contact');

        assert.ok(within(row('Contact us', group('editor.add.group.pages'))).getByText('/contact'));
        assert.equal(screen.queryByRole('group', { name: t('editor.add.group.categories') }), null);
        assert.equal(screen.queryByText(t('editor.add.search.searching')), null, 'what is listed is not waited for');
    });

    it('adds under them only what the lists cannot hold, a thing of another kind the shop found', async () => {
        const brand: FoundThing = { kind: 'brand', label: 'A brand', reference: { k: 'brand', id: 4 }, name: 'Bagsmith', path: 'Makers' };
        const drawn = draw(bar(item('one')));
        await drawn.listing(catalogue);

        await drawn.search('bag', found([bags, brand]));

        assert.deepEqual(rowsOf(group('editor.add.group.categories')), ['Bags', 'Bags › Satchels']);
        assert.deepEqual(rowsOf(screen.getByRole('group', { name: 'A brand' })), ['Bagsmith']);
        assert.ok(within(row('Bagsmith')).getByText('Makers'));
    });

    it('puts what the shop found under the same headings where the shop cannot list its catalogue', async () => {
        const drawn = draw(bar(item('one')), { catalogued: false });

        await drawn.search('a', found([bags, contact]));

        assert.ok(within(row('Bags', group('editor.add.group.categories'))).getByText('Women'));
        assert.ok(within(row('Contact us', group('editor.add.group.pages'))).getByText('contact'));
    });

    it('says nothing is called what was typed once neither the lists nor the shop have anything of that name', async () => {
        const drawn = draw(bar(item('one')));
        await drawn.listing(catalogue);

        type('zzz');
        assert.equal(screen.queryByText(t('editor.add.none', 'zzz')), null, 'the shop has not answered yet');
        await drawn.search('zzz', found([]));

        assert.ok(screen.getByText(t('editor.add.none', 'zzz')));
    });

    it('asks for the next page when more are offered, and keeps what is already shown', async () => {
        const drawn = draw(bar(item('one')), { catalogued: false });
        await drawn.search('bag', found([bags], true));

        fireEvent.click(screen.getByRole('button', { name: t('editor.add.search.more') }));
        await drawn.answerSearch(found([contact]));

        assert.deepEqual(drawn.asked.map((one) => [one.words, one.storeId, one.page]), [['bag', STORE_VIEW, 1], ['bag', STORE_VIEW, 2]]);
        assert.ok(row('Bags'));
        assert.ok(row('Contact us'));
    });

    it('shows nothing found for the words before the ones that are typed now', async () => {
        const drawn = draw(bar(item('one')), { catalogued: false });
        const typed = (words: string) =>
            fireEvent.input(screen.getByRole('searchbox', { name: t('editor.add.search.label') }), { target: { value: words } });
        typed('bag');
        drawn.time.advance(SEARCH_AFTER_MS);
        typed('contact');
        await drawn.answerSearch(found([bags]));

        assert.equal(screen.queryByText('Bags'), null);
        drawn.time.advance(SEARCH_AFTER_MS);
        await drawn.answerSearch(found([contact]));
        assert.ok(row('Contact us'));
    });

    it('says in a row that the bar already leads to the thing', async () => {
        const drawn = draw(bar(item('one', CATEGORY)), { catalogued: false });

        await drawn.search('bag', found([bags, contact]));

        assert.ok(within(row('Bags')).getByText(t('editor.add.tag.inBar')));
        assert.equal(within(row('Contact us')).queryByText(t('editor.add.tag.inBar')), null);
    });

    it('adds a thing it found as one item and leaves the pane', async () => {
        const drawn = draw(bar(item('one')), { catalogued: false });
        await drawn.search('any', found([contact]));

        fireEvent.click(row('Contact us'));

        const last = lastInBar(drawn.changed());
        assert.ok(last.kind === 'item');
        assert.deepEqual(last.values['link'], PAGE);
        assert.equal(drawn.lefts(), 1);
    });

    it('shows a thing nothing the pane adds into accepts as a row nobody can press', async () => {
        const nothing: FoundThing = { kind: 'zzz', label: 'Odd', reference: { k: 'zzz' }, name: 'Odd one', path: '' };
        const drawn = draw(bar(item('one')), { catalogued: false });

        await drawn.search('odd', found([nothing]));

        assert.ok(row('Odd one').hasAttribute('disabled'));
        assert.ok(within(row('Odd one')).getByText(t('editor.add.nowhere')));
    });
});
