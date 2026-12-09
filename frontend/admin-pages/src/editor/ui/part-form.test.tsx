/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The form of the selected part, drawn from the kinds' descriptions: one control for each type of field, a title
 * typed for one store view at a time, what may open under an item where it stands, and a value handed to the model
 * only once it is whole.
 *
 * The cases of each rule are the domain's (`field-values`, `submenu-choice`); what is proven here is that the form
 * reaches them and that what it writes is what the model takes.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import { applyEdit } from '../application/tree-edits.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import type { Descriptions, FieldDescription, FieldType, KindDescription } from '../domain/kind-descriptions.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import { FormRegion } from './FormRegion.tsx';

afterEach(cleanup);

const descriptions = editorDescriptions();

const described = (name: string, type: FieldType, more: Partial<FieldDescription> = {}): FieldDescription => ({
    name,
    label: name,
    type,
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
    ...more,
});

const sample: KindDescription = {
    code: 'sample',
    label: 'Sample',
    fields: [
        described('badge', 'text', { maxLength: 40 }),
        described('hl', 'flag'),
        described('amount', 'number', { minimum: 1, maximum: 12 }),
        described('sort', 'choice', { choices: [{ value: 'pos', label: 'In order' }, { value: 'name', label: 'By name' }] }),
        described('t', 'titles'),
        described('link', 'reference', { referenceKinds: ['cat', 'none'] }),
        described('cond', 'rule'),
        described('hide', 'screens'),
        described('bw', 'widths'),
        described('pic', 'record', { fields: [described('file', 'text', { required: true }), described('size', 'number', { minimum: 1 })] }),
        described('ov', 'records', {
            keyField: 'cat',
            fields: [described('cat', 'reference', { required: true, referenceKinds: ['cat'] }), described('hide', 'flag')],
        }),
    ],
    places: ['top'],
    placeOfChildren: null,
    submenuField: null,
    startingValues: {},
    startingChildren: [],
};
const sampleDescriptions: Descriptions = { ...descriptions, parts: [...descriptions.parts, sample] };

const samplePart = (values: Part['values'] = {}): Part => ({
    id: 's1',
    kind: 'sample',
    values: {
        badge: 'New',
        hl: true,
        amount: 4,
        sort: 'pos',
        t: { '*': 'Bags' },
        link: { k: 'cat', id: 5 },
        cond: { all: [] },
        hide: { m: { s: true } },
        bw: { m: { s: 6 } },
        pic: { file: 'a.jpg' },
        ov: [{ cat: { k: 'cat', id: 4 }, hide: true }],
        ...values,
    },
    children: [],
    listsChildren: false,
});

const bag = (extra: StoredObject = {}): StoredObject =>
    ({ id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'none', ...extra });

const bar = (...kids: StoredObject[]): Tree => treeOf(storedTree(kids.length === 0 ? [bag()] : kids));

const partOf = (tree: Tree, id: string): Part => {
    const found = locate(tree.parts, id);
    if (found === null) {
        throw new Error(`The fixture has no part ${id}.`);
    }

    return found.part;
};

/** The form of `part`, with every change it hands to the model collected. */
function draw(part: Part, over: { readonly descriptions?: Descriptions; readonly parts?: readonly Part[]; readonly readOnly?: boolean } = {}): FieldChange[] {
    const changes: FieldChange[] = [];
    drawInPage(
        <FormRegion
            part={part}
            descriptions={over.descriptions ?? sampleDescriptions}
            {...(over.parts === undefined ? {} : { parts: over.parts })}
            onBack={(): void => undefined}
            onField={over.readOnly === true ? null : (change): void => void changes.push(change)}
        />,
    );

    return changes;
}

const input = (name: string, within_: HTMLElement | null = null): HTMLInputElement => {
    const found = (within_ === null ? screen : within(within_)).getByRole('textbox', { name });
    assert.ok(found instanceof HTMLInputElement);

    return found;
};

const typeInto = (name: string, value: string, inside: HTMLElement | null = null): void =>
    void fireEvent.input(input(name, inside), { target: { value } });

const choose = (name: string, value: string, inside: HTMLElement | null = null): void => {
    const select = (inside === null ? screen : within(inside)).getByRole('combobox', { name });
    fireEvent.change(select, { target: { value } });
};

const group = (name: string): HTMLElement => screen.getByRole('group', { name });

describe('the control each type of field is drawn with', () => {
    const rows: readonly (readonly [FieldType, () => void])[] = [
        ['text', () => assert.equal(input('badge').value, 'New')],
        ['flag', () => assert.equal(screen.getByRole('switch', { name: 'hl' }).getAttribute('aria-checked'), 'true')],
        ['number', () => assert.equal(input('amount').value, '4')],
        ['choice', () => {
            const select = screen.getByRole('combobox', { name: 'sort' });
            assert.ok(select instanceof HTMLSelectElement);
            assert.equal(select.value, 'pos');
            assert.deepEqual([...select.options].map((option) => option.textContent), ['In order', 'By name']);
        }],
        ['titles', () => {
            assert.equal(input('t').value, 'Bags');
            assert.ok(screen.getByRole('combobox', { name: editorWording('editor.form.titles.storeView') }));
        }],
        ['reference', () => {
            const kind = screen.getByRole('combobox', { name: 'link' });
            assert.ok(kind instanceof HTMLSelectElement);
            assert.equal(kind.value, 'cat');
            const id = screen.getAllByRole('textbox', { name: 'id' }).at(0);
            assert.ok(id instanceof HTMLInputElement);
            assert.equal(id.value, '5', 'the fields of the chosen kind come from its own description');
        }],
        ['rule', () => assert.ok(within(group('cond')).getByText(editorWording('editor.form.fixed.notYet')))],
        ['screens', () => assert.ok(within(group('hide')).getByText(editorWording('editor.form.fixed.notYet')))],
        ['widths', () => assert.ok(within(group('bw')).getByText(editorWording('editor.form.fixed.notYet')))],
        ['record', () => assert.equal(input('file', group('pic')).value, 'a.jpg')],
        ['records', () => {
            const rowsOf = group('ov');
            assert.equal(within(rowsOf).getAllByRole('switch', { name: 'hide' }).at(0)?.getAttribute('aria-checked'), 'true');
            assert.ok(within(rowsOf).getByRole('button', { name: editorWording('editor.form.records.remove') }));
        }],
    ];

    for (const [type, shown] of rows) {
        it(`draws a field of type ${type} with the control that edits it, holding what the part holds`, () => {
            draw(samplePart());

            shown();
        });
    }

    it('shows a field of a type this screen does not know as unchangeable, with a word saying so, and writes nothing', () => {
        const type: string = 'constellation';
        const future: KindDescription = {
            ...sample,
            code: 'future',
            fields: [{ ...described('glow', 'text'), type: type as FieldType }, described('badge', 'text')],
        };
        const changes = draw(
            { ...samplePart({ glow: { tint: 'gold' } }), kind: 'future' },
            { descriptions: { ...sampleDescriptions, parts: [...sampleDescriptions.parts, future] } },
        );

        assert.ok(within(group('glow')).getByText(editorWording('editor.form.fixed.unknown')));
        assert.equal(within(group('glow')).queryByRole('textbox'), null);
        typeInto('badge', 'Sale');
        assert.deepEqual(changes, [{ partId: 's1', field: 'badge', value: 'Sale' }], 'the fields it does know are still edited');
    });

    it('shows a part whose kind describes itself as nothing with no form, and says so', () => {
        const changes = draw({ ...samplePart(), kind: 'stars' });

        assert.ok(screen.getByText(editorWording('editor.form.undescribed')));
        assert.equal(screen.queryByRole('textbox'), null);
        assert.deepEqual(changes, []);
    });

    it('offers nothing to change to an admin who may only look', () => {
        draw(samplePart({ ov: [] }), { readOnly: true });

        assert.equal(input('badge').disabled, true);
        assert.equal(screen.getByRole('switch', { name: 'hl' }).hasAttribute('disabled'), true);
        assert.equal(screen.getByRole('combobox', { name: 'sort' }).hasAttribute('disabled'), true);
        assert.equal(screen.queryByRole('button', { name: editorWording('editor.form.titles.add') }), null);
        assert.equal(screen.queryByText(editorWording('editor.form.records.add')), null, 'no entry can be added');
    });
});

describe('the title of an item', () => {
    const item = (): Part => partOf(bar(bag({ t: { '*': 'Bags', de: 'Taschen' } })), 'i_bags');

    it('is typed for the store views as a whole, carrying the other store views as they were', () => {
        const changes = draw(item(), { descriptions });

        typeInto('t', 'Handbags');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: { '*': 'Handbags', de: 'Taschen' } }]);
    });

    it('is typed for the store view chosen, which the form names', () => {
        const changes = draw(item(), { descriptions });

        choose(editorWording('editor.form.titles.storeView'), 'de');
        assert.equal(input('t').value, 'Taschen');
        typeInto('t', 'Taschen und mehr');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: { '*': 'Bags', de: 'Taschen und mehr' } }]);
    });

    it('returns the part to the fallback when it is emptied, and says what the fallback is', () => {
        const changes = draw(partOf(bar(bag()), 'i_bags'), { descriptions });
        assert.equal(screen.queryByText(editorWording('editor.form.titles.empty')), null, 'a title is typed, so nothing is said about the fallback');

        typeInto('t', '');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: {} }]);
    });

    it('says what an empty title shows while none is typed', () => {
        draw(partOf(bar(bag({ t: {} })), 'i_bags'), { descriptions });

        assert.ok(screen.getByText(editorWording('editor.form.titles.empty')));
    });

    it('starts a store view that has none without writing anything until a title is typed in it', () => {
        const changes = draw(item(), { descriptions });

        typeInto(editorWording('editor.form.titles.other'), 'fr');
        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.form.titles.add') }));

        const select = screen.getByRole('combobox', { name: editorWording('editor.form.titles.storeView') });
        assert.ok(select instanceof HTMLSelectElement);
        assert.equal(select.value, 'fr');
        assert.equal(input('t').value, '');
        assert.deepEqual(changes, []);
    });
});

describe('a value handed to the model only once it is whole', () => {
    it('is held back for a reference of a kind that needs more, and written once the rest is filled in', () => {
        const changes = draw(partOf(bar(), 'i_bags'), { descriptions });

        choose('link', 'cat');
        assert.deepEqual(changes, [], 'a category without its id is no link yet');
        assert.ok(screen.getByText(editorWording('editor.form.reference.incomplete')));
        typeInto('id', '5');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 'link', value: { k: 'cat', id: 5 } }]);
    });

    it('is written at once for a reference of a kind that needs nothing more', () => {
        const changes = draw(partOf(bar(bag({ link: { k: 'cat', id: 5 } })), 'i_bags'), { descriptions });

        choose('link', 'none');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 'link', value: { k: 'none' } }]);
    });

    it('is held back for a number outside its range, which the form says, and written inside it', () => {
        const changes = draw(samplePart());

        typeInto('amount', '13');
        assert.ok(screen.getByText(editorWording('editor.form.problem.aboveMaximum').replace('%1', '12')));
        assert.deepEqual(changes, []);
        typeInto('amount', '12');

        assert.deepEqual(changes, [{ partId: 's1', field: 'amount', value: 12 }]);
    });
});

describe('the list of records of a field', () => {
    it('takes an entry out', () => {
        const changes = draw(samplePart());

        fireEvent.click(within(group('ov')).getByRole('button', { name: editorWording('editor.form.records.remove') }));

        assert.deepEqual(changes, [{ partId: 's1', field: 'ov', value: [] }]);
    });

    it('frames each entry under what it is about, and takes out the entry whose control is pressed', () => {
        const two = [{ cat: { k: 'cat', id: 4 }, hide: true }, { cat: { k: 'cat', id: 9 } }];
        const changes = draw(samplePart({ ov: two }));

        const second = within(group('cat 9'));
        assert.ok(group('cat 4'), 'each entry has a head naming it');
        fireEvent.click(second.getByRole('button', { name: editorWording('editor.form.records.remove') }));

        assert.deepEqual(changes, [{ partId: 's1', field: 'ov', value: [two[0]] }]);
    });

    it('draws the fields of a new entry only once an entry is asked for, and adds it once the one that names it is whole', () => {
        const changes = draw(samplePart({ ov: [{ cat: { k: 'cat', id: 4 } }] }));
        const adding = within(group('ov'));
        assert.equal(adding.getAllByRole('combobox', { name: 'cat' }).length, 1, 'only the entry the part holds is drawn');

        fireEvent.click(adding.getByRole('button', { name: editorWording('editor.form.records.add') }));
        const added = adding.getAllByRole('combobox', { name: 'cat' }).at(-1);
        assert.equal(adding.getAllByRole('combobox', { name: 'cat' }).length, 2);
        assert.ok(added);
        fireEvent.change(added, { target: { value: 'cat' } });
        assert.deepEqual(changes, []);
        fireEvent.input(adding.getAllByRole('textbox', { name: 'id' }).at(-1) ?? added, { target: { value: '9' } });

        assert.deepEqual(changes, [{
            partId: 's1',
            field: 'ov',
            value: [{ cat: { k: 'cat', id: 4 } }, { cat: { k: 'cat', id: 9 } }],
        }]);
        assert.equal(adding.getAllByRole('combobox', { name: 'cat' }).length, 1, 'the new entry is closed once it is added');
    });
});

describe('the sections of a form', () => {
    const sectioned: KindDescription = {
        ...sample,
        code: 'sectioned',
        fields: [
            described('badge', 'text'),
            described('hl', 'flag', { group: 'Emphasis' }),
            described('amount', 'number', { group: 'Emphasis' }),
            described('sort', 'choice', { group: 'Order', choices: [{ value: 'pos', label: 'In order' }] }),
        ],
    };

    it('stand under a heading each, in the kind\'s order, a field of no group standing under none', () => {
        draw(
            { ...samplePart(), kind: 'sectioned' },
            { descriptions: { ...sampleDescriptions, parts: [...sampleDescriptions.parts, sectioned] } },
        );

        assert.deepEqual(screen.getAllByRole('heading', { level: 4 }).map((heading) => heading.textContent), ['Emphasis', 'Order']);
        const emphasis = within(group('Emphasis'));
        assert.ok(emphasis.getByRole('switch', { name: 'hl' }));
        assert.ok(emphasis.getByRole('textbox', { name: 'amount' }));
        assert.equal(emphasis.queryByRole('combobox', { name: 'sort' }), null, 'a field stands in its own group only');
        assert.ok(within(group('Order')).getByRole('combobox', { name: 'sort' }));
        assert.ok(input('badge').closest('[role="group"]') === null, 'a field of no group stands under no heading');
    });
});

describe('what may open under an item', () => {
    it('is offered the shapes that open where the item stands: an item in a dropdown, nothing or a dropdown', () => {
        const tree = bar(bag({ sub: 'drop', kids: [{ id: 'inner', k: 'item', link: { k: 'none' }, sub: 'none' }] }));
        draw(partOf(tree, 'inner'), { descriptions, parts: tree.parts });

        const select = screen.getByRole('combobox', { name: 'sub' });
        assert.ok(select instanceof HTMLSelectElement);
        assert.deepEqual([...select.options].map((option) => option.value), ['none', 'drop']);
    });
});

interface Seen {
    tree: Tree;
    readonly refusals: Refusal[];
}

/** The form wired to the real model, the way the screen wires it: each change is applied to the tree as it stood when the last render ended. */
function Host({ first, selected, seen }: { readonly first: Tree; readonly selected: string; readonly seen: Seen }): JSX.Element {
    const [tree, setTree] = useState(first);
    const latest = useRef(tree);
    latest.current = tree;
    seen.tree = tree;

    return (
        <FormRegion
            part={partOf(tree, selected)}
            descriptions={descriptions}
            parts={tree.parts}
            onBack={(): void => undefined}
            onField={(change): void => {
                const result = applyEdit(latest.current, descriptions, { kind: 'setField', change });
                if (result.ok) {
                    setTree(result.tree);
                } else {
                    seen.refusals.push(result.refusal);
                }
            }}
        />
    );
}

const drawHost = (first: Tree, selected = 'i_bags'): Seen => {
    const seen: Seen = { tree: first, refusals: [] };
    drawInPage(<Host first={first} selected={selected} seen={seen} />);

    return seen;
};

describe('changing what opens under an item, through the model', () => {
    it('makes a panel of an item that opened nothing, with the one empty column the description starts a panel with', () => {
        const seen = drawHost(bar());

        choose('sub', 'mega');

        const item = partOf(seen.tree, 'i_bags');
        assert.equal(item.values['sub'], 'mega');
        assert.deepEqual(item.children.map((child) => [child.kind, child.values, child.children.length]), [['col', { w: 12 }, 0]]);
        assert.deepEqual(seen.refusals, []);
    });

    it('asks for the category the tabs come from, and makes the item only when it has one', async () => {
        const seen = drawHost(bar());

        choose('sub', 'tabs');
        assert.equal(partOf(seen.tree, 'i_bags').values['sub'], 'none', 'tabs without their source are a tree the engine refuses');
        assert.ok(screen.getByText(/^editor\.form\.pending/));
        choose('src', 'cat');
        assert.equal(partOf(seen.tree, 'i_bags').values['sub'], 'none', 'a category with no id is no source yet');
        typeInto('id', '7');

        await waitFor(() => assert.equal(partOf(seen.tree, 'i_bags').values['sub'], 'tabs'));
        const item = partOf(seen.tree, 'i_bags');
        assert.deepEqual(item.values['src'], { k: 'cat', id: 7 });
        assert.deepEqual(item.children.map((child) => child.kind), ['col'], 'it holds the columns a panel holds');
        assert.deepEqual(seen.refusals, []);
    });
});
