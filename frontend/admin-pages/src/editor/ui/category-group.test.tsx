/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The screen of one category group: the subcategories the server says it considers, those it leaves out with the
 * rule that leaves each out, a way to leave one out by hand, and turning the group into links of its own — which
 * asks first, names the store view it is about, and is not offered where a block of links cannot stand.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import type { GroupConverting, GroupEntry, GroupViewing } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { NewPart } from '../domain/category-group.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import { CategoryGroupRegion } from './CategoryGroupRegion.tsx';

afterEach(cleanup);

const GROUP = 'g_col';
const IN_THE_BAR = 'g_bar';
const STORE = 'Shop in German';

/** A phrase as these tests word it, with the values it is given filled in. */
const worded = (key: string, ...values: readonly (string | number)[]): string =>
    values.reduce<string>((text, value, at) => text.replace(`%${String(at + 1)}`, String(value)), editorWording(key));

const tree = (): Tree => treeOf(storedTree([
    {
        id: 'it1',
        k: 'item',
        link: { k: 'none' },
        sub: 'mega',
        kids: [{
            id: 'col1',
            k: 'col',
            w: 12,
            kids: [{ id: GROUP, k: 'cats', root: { k: 'cat', id: 11 }, ov: [] }],
        }],
    },
    { id: IN_THE_BAR, k: 'cats', root: { k: 'cat', id: 11 } },
]));

const partOf = (from: Tree, id: string): Part => {
    const found = locate(from.parts, id);
    assert.ok(found !== null);

    return found.part;
};

const entry = (fields: Partial<GroupEntry> & { readonly categoryId: number }): GroupEntry =>
    ({ title: 'Totes', ownTitle: '', badge: '', leftOut: '', ...fields });

/** The subcategories the server answers: two printed, one left out because nothing can be bought in it. */
const answered: readonly GroupEntry[] = [
    entry({ categoryId: 20, title: 'Totes' }),
    entry({ categoryId: 21, title: 'Clutch bags', ownTitle: 'Clutch bags', badge: 'New' }),
    entry({ categoryId: 22, title: 'Backpacks', leftOut: 'nothingToBuy' }),
];

const links: NewPart = {
    kind: 'links',
    values: { t: { '*': 'By style' } },
    parts: [{ kind: 'link', values: { link: { k: 'cat', id: 20 } }, parts: [] }],
};

interface Drawn {
    readonly edits: TreeEdit[];
    readonly asked: { partId: string; storeId: number }[];
}

function draw(
    partId: string = GROUP,
    options: { readonly entries?: readonly GroupEntry[]; readonly mayEdit?: boolean; readonly turned?: () => Promise<NewPart> } = {}
): Drawn {
    const edits: TreeEdit[] = [];
    const asked: { partId: string; storeId: number }[] = [];
    const viewing: GroupViewing = {
        read: (part: string, storeId: number): Promise<readonly GroupEntry[]> => {
            asked.push({ partId: part, storeId });

            return Promise.resolve(options.entries ?? answered);
        },
    };
    const converting: GroupConverting = {
        linksOf: (): Promise<NewPart> => (options.turned ?? ((): Promise<NewPart> => Promise.resolve(links)))(),
    };
    const parts = tree().parts;
    drawInPage(
        <CategoryGroupRegion
            part={partOf(tree(), partId)}
            descriptions={editorDescriptions()}
            parts={parts}
            group={{
                viewing,
                converting: options.mayEdit === false ? null : converting,
                storeId: 2,
                storeName: STORE,
                saved: 7,
                logger: { error: (): void => undefined },
            }}
            onEdit={options.mayEdit === false ? null : (edit: TreeEdit): void => void edits.push(edit)}
        />,
    );

    return { edits, asked };
}

describe('the subcategories a group will print', () => {
    it('shows each under the title it will print, for the store view the screen is looking at', async () => {
        const drawn = draw();

        await waitFor(() => assert.ok(screen.getByText('Clutch bags')));
        assert.deepEqual(drawn.asked, [{ partId: GROUP, storeId: 2 }]);
        assert.ok(screen.getByText(worded('editor.group.inStore', STORE)));
        assert.ok(screen.getByText('Totes'));
    });

    it('stands each on a row of a list of its own, the reason a subcategory is left out in its row and its control at the row', async () => {
        draw();
        await waitFor(() => assert.ok(screen.getByText('Clutch bags')));

        const rows = within(screen.getByRole('list', { name: worded('editor.group.title') })).getAllByRole('listitem');
        const reason = worded('editor.group.leftOut.nothingToBuy');

        assert.equal(rows.length, 3);
        assert.ok(rows[2]?.textContent?.includes('Backpacks') === true && rows[2].textContent.includes(reason));
        assert.ok(rows[1]?.textContent?.includes(reason) === false, 'the reason is not run on after the name before it');
        assert.equal(within(rows[2] as HTMLElement).getByText(reason).textContent, reason, 'the reason is a line of its own');
        assert.ok(within(rows[0] as HTMLElement).getByRole('button', { name: worded('editor.group.hide') }));
    });

    it('says which are left out and which rule leaves each one out', async () => {
        draw();

        await waitFor(() => assert.ok(screen.getByText(worded('editor.group.leftOut.nothingToBuy'))));
        assert.ok(screen.getByText(worded('editor.group.leftOutSummary', 1)));
    });

    it('leaves a subcategory out of the group by marking it on the group itself', async () => {
        const drawn = draw();
        await waitFor(() => assert.ok(screen.getByText('Totes')));

        const buttons = screen.getAllByRole('button', { name: worded('editor.group.hide') });
        await act(async () => void fireEvent.click(buttons[0] as HTMLElement));

        assert.deepEqual(drawn.edits, [{
            kind: 'setField',
            change: { partId: GROUP, field: 'ov', value: [{ cat: { k: 'cat', id: 20 }, hide: true }] },
        }]);
    });
});

describe('turning a group into links of its own', () => {
    it('asks first, names the store view the list comes from, and changes nothing until it is answered', async () => {
        const drawn = draw();
        await waitFor(() => assert.ok(screen.getByText('Totes')));

        await act(async () => void fireEvent.click(
            screen.getByRole('button', { name: worded('editor.group.convert.open') })
        ));

        assert.ok(screen.getByText(worded('editor.group.convert.question', 2, STORE)));
        assert.deepEqual(drawn.edits, []);
    });

    it('puts the links the server worked out in the place of the group once it is confirmed', async () => {
        const drawn = draw();
        await waitFor(() => assert.ok(screen.getByText('Totes')));
        await act(async () => void fireEvent.click(
            screen.getByRole('button', { name: worded('editor.group.convert.open') })
        ));

        await act(async () => void fireEvent.click(
            screen.getByRole('button', { name: worded('editor.group.convert.confirm') })
        ));

        assert.deepEqual(drawn.edits, [{ kind: 'replace', partId: GROUP, part: links }]);
    });

    it('is not offered for a group that stands where a block of links cannot, and says why', async () => {
        draw(IN_THE_BAR);

        await waitFor(() => assert.ok(screen.getByText(worded('editor.group.convert.onlyInColumn'))));
        assert.ok(screen.queryByRole('button', { name: worded('editor.group.convert.open') }) === null);
    });
});
