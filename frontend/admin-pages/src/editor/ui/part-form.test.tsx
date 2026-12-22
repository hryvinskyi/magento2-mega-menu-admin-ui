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
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import type { Descriptions, FieldDescription, FieldType, KindDescription } from '../domain/kind-descriptions.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import { linkedIn } from '../domain/linked-things.ts';
import { FormRegion } from './FormRegion.tsx';
import { LinkedNamingContext } from './linked-naming.ts';
import { PicturePortsContext, type PicturePorts } from './picture-ports.ts';
import { DEFAULT_TITLE_VIEW, TitleViewContext, type ViewedWording } from './title-view.ts';

afterEach(cleanup);

const descriptions = editorDescriptions();

/** The shop's German store view, read beside its English default one. */
const GERMAN: ViewedWording = { code: 'de', defaultWording: false, name: 'Deutsch', defaultName: 'English' };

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

/** What the shop calls the category the fixtures' items lead to, as the editor's document names it. */
const HANDBAGS = linkedIn(
    [{ storeId: 1, reference: { k: 'cat', id: 11 }, name: 'Handbags', address: 'https://shop.test/women/handbags.html', products: 92 }],
    [1]
);

/** The form of `part`, with every change it hands to the model collected; in the default store view unless `view` says. */
function draw(
    part: Part,
    over: {
        readonly descriptions?: Descriptions;
        readonly parts?: readonly Part[];
        readonly readOnly?: boolean;
        readonly linked?: typeof HANDBAGS;
        readonly pictures?: PicturePorts;
        readonly view?: ViewedWording;
    } = {}
): FieldChange[] {
    const changes: FieldChange[] = [];
    drawInPage(
        <TitleViewContext.Provider value={over.view ?? DEFAULT_TITLE_VIEW}>
            <LinkedNamingContext.Provider value={{ linked: over.linked ?? (() => null), learn: (): void => undefined }}>
                <PicturePortsContext.Provider value={over.pictures ?? { choosing: null, files: null }}>
                    <FormRegion
                        part={part}
                        descriptions={over.descriptions ?? sampleDescriptions}
                        {...(over.parts === undefined ? {} : { parts: over.parts })}
                        onBack={(): void => undefined}
                        onField={over.readOnly === true ? null : (change): void => void changes.push(change)}
                    />
                </PicturePortsContext.Provider>
            </LinkedNamingContext.Provider>
        </TitleViewContext.Provider>,
    );

    return changes;
}

/** The form of a part that is changed by what the form writes, as the menu on the screen is. */
function EditedForm({ start }: { readonly start: Part }): JSX.Element {
    const [part, change] = useState(start);

    return (
        <FormRegion part={part} descriptions={sampleDescriptions} onBack={(): void => undefined}
            onField={({ field, value }) => change({ ...part, values: { ...part.values, [field]: value } })} />
    );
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
        ['titles', () => assert.equal(input('t').value, 'Bags')],
        ['reference', () => {
            const kind = screen.getByRole('combobox', { name: 'link' });
            assert.ok(kind instanceof HTMLSelectElement);
            assert.equal(kind.value, 'cat');
            const id = screen.getAllByRole('textbox', { name: 'id' }).at(0);
            assert.ok(id instanceof HTMLInputElement);
            assert.equal(id.value, '5', 'the fields of the chosen kind come from its own description');
        }],
        ['rule', () => assert.ok(within(group('cond')).getByText(editorWording('editor.rule.always')))],
        ['screens', () => assert.ok(within(group(editorWording('editor.form.shownOn'))).getByText(editorWording('editor.form.noTheme')))],
        ['widths', () => assert.ok(within(group('bw')).getByText(editorWording('editor.form.noTheme')))],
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
        assert.ok(within(group('glow')).queryByRole('textbox') === null);
        typeInto('badge', 'Sale');
        assert.deepEqual(changes, [{ partId: 's1', field: 'badge', value: 'Sale' }], 'the fields it does know are still edited');
    });

    it('shows a part whose kind describes itself as nothing with no form, and says so', () => {
        const changes = draw({ ...samplePart(), kind: 'stars' });

        assert.ok(screen.getByText(editorWording('editor.form.undescribed')));
        assert.ok(screen.queryByRole('textbox') === null);
        assert.deepEqual(changes, []);
    });

    it('shows an admin who may only look what the part holds as text, and draws no field', () => {
        const { amount: _none, ...values } = samplePart({ link: { k: 'cat', id: 11 } }).values;
        draw({ ...samplePart(), values }, { readOnly: true, linked: HANDBAGS });

        const fields = ['textbox', 'combobox', 'switch', 'radio'].filter((role) => screen.queryAllByRole(role).length > 0);
        assert.deepEqual(fields, []);
        assert.equal(screen.getAllByRole('button').length, 1, 'the way back alone is left to press');
        assert.deepEqual(
            ['badge', 'hl', 'amount', 'sort', 't', 'link'].map((name) => group(name).textContent),
            ['New', editorWording('editor.form.yes'), editorWording('editor.form.none'), 'In order', 'Bags', 'Handbags']
        );
    });
});

describe('the title of an item', () => {
    const item = (): Part => partOf(bar(bag({ t: { '*': 'Bags', de: 'Taschen' } })), 'i_bags');

    it('is typed for the store views as a whole, carrying the other store views as they were', () => {
        const changes = draw(item(), { descriptions });

        typeInto('t', 'Handbags');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: { '*': 'Handbags', de: 'Taschen' } }]);
    });

    it('is typed for the store view the screen is looked at in, over the title every store view falls back to', () => {
        const changes = draw(item(), { descriptions, view: GERMAN });

        assert.equal(input('t').value, 'Taschen');
        typeInto('t', 'Taschen und mehr');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: { '*': 'Bags', de: 'Taschen und mehr' } }]);
    });

    it('shows the title every store view falls back to while the store view looked at has none, and says so', () => {
        draw(partOf(bar(bag()), 'i_bags'), { descriptions, view: GERMAN });

        assert.equal(input('t').value, '');
        assert.equal(input('t').placeholder, 'Bags');
        assert.ok(screen.getByText('editor.form.titles.inView Deutsch English Bags'));
        assert.ok(screen.queryByRole('alert') === null, 'it has a title to show');
    });

    it('holds nothing for the store views as a whole when it is emptied', () => {
        const changes = draw(partOf(bar(bag()), 'i_bags'), { descriptions });

        typeInto('t', '');

        assert.deepEqual(changes, [{ partId: 'i_bags', field: 't', value: {} }]);
    });

    it('is asked for when nothing else gives the item a name', () => {
        draw(partOf(bar(bag({ t: {} })), 'i_bags'), { descriptions });

        assert.equal(screen.getByRole('alert').textContent, editorWording('editor.form.titles.needed'));
    });

    it('names what an empty title shows when the name of what the item leads to is known', () => {
        draw(partOf(bar(bag({ t: {}, link: { k: 'cat', id: 11 } })), 'i_bags'), { descriptions, linked: HANDBAGS });

        assert.equal(group('t').textContent, 'Handbags');
    });

    it('says a part its link does not name has no title, and nothing of what an empty one shows', () => {
        draw(samplePart({ t: {}, link: { k: 'cat', id: 11 } }), { linked: HANDBAGS });

        const title = document.getElementById('mega-menu-part-s1-t');
        assert.ok(title instanceof HTMLInputElement && title.value === '', 'the title is drawn, and empty');
        assert.equal(title.placeholder, editorWording('editor.form.none'));
        assert.ok(screen.queryByText(editorWording('editor.form.titles.empty')) === null, 'no word under it about a fallback');
    });

});

describe('the thing a reference leads to', () => {
    it('is said under it: its name, the page of the shop it opens and the products that page lists', () => {
        draw(partOf(bar(bag({ link: { k: 'cat', id: 11 } })), 'i_bags'), { descriptions, linked: HANDBAGS });

        assert.ok(screen.getByText('/women/handbags.html · editor.form.reference.products.other 92 %2 %3'));
    });
});

describe('the picture a part shows', () => {
    const banner: KindDescription = { ...sample, code: 'banner', label: 'Banner', fields: [described('img', 'shownPicture', { required: true })] };
    const withBanner: Descriptions = { ...descriptions, parts: [...descriptions.parts, banner] };
    const bannerPart = (img?: StoredObject): Part =>
        ({ id: 'b1', kind: 'banner', values: img === undefined ? {} : { img }, children: [], listsChildren: false });
    const files = (known: Readonly<Record<string, { width: number; height: number; bytes: number }>>): PicturePorts['files'] => ({
        of: (path: string) => Promise.resolve(known[path] ?? null),
    });
    const choosing = (path: string): PicturePorts['choosing'] => ({ choose: () => Promise.resolve(path) });

    it('is named with its size and weight, and says how large the part shows it', async () => {
        draw(bannerPart({ file: 'wysiwyg/autumn/weekender.jpg', w: 280, h: 350 }), {
            descriptions: withBanner,
            pictures: { choosing: null, files: files({ 'wysiwyg/autumn/weekender.jpg': { width: 1200, height: 1500, bytes: 86016 } }) },
        });

        assert.ok(await screen.findByText('weekender.jpg · editor.form.picture.size 1200 1500 84'));
        assert.ok(screen.getByText('editor.form.picture.shown 280 350 %3'));
    });

    it('is written as chosen, at the width the part showed a picture, as tall as the picture chosen', async () => {
        const changes = draw(bannerPart({ file: 'wysiwyg/old.jpg', w: 280, h: 350 }), {
            descriptions: withBanner,
            pictures: { choosing: choosing('wysiwyg/b.png'), files: files({ 'wysiwyg/b.png': { width: 800, height: 600, bytes: 1000 } }) },
        });

        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.partDesign.changePicture') }));

        await waitFor(() => assert.deepEqual(changes, [{ partId: 'b1', field: 'img', value: { file: 'wysiwyg/b.png', w: 280, h: 210 } }]));
    });

    for (const [why, read] of [
        ['is no picture the shop can show', files({})],
        ['could not be read', { of: () => Promise.reject(new Error('Offline')) }],
    ] as const) {
        it(`is not written when the file chosen ${why}, and says so`, async () => {
            const changes = draw(bannerPart(), {
                descriptions: withBanner,
                pictures: { choosing: choosing('wysiwyg/notes.txt'), files: read },
            });

            fireEvent.click(screen.getByRole('button', { name: editorWording('editor.partDesign.choosePicture') }));

            assert.ok(await screen.findByText(editorWording('editor.form.picture.unreadable')));
            assert.deepEqual(changes, []);
        });
    }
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

    it('keeps what is typed in an entry with that entry when one before it is taken out', () => {
        const two = [{ cat: { k: 'cat', id: 4 } }, { cat: { k: 'cat', id: 9 } }];
        const entry = (id: number) => within(group(`cat ${id}`));
        drawInPage(<EditedForm start={samplePart({ ov: two })} />);
        fireEvent.input(entry(9).getByRole('textbox', { name: 'id' }), { target: { value: 'no number' } });

        fireEvent.click(entry(4).getByRole('button', { name: editorWording('editor.form.records.remove') }));

        assert.equal(entry(9).getByRole<HTMLInputElement>('textbox', { name: 'id' }).value, 'no number');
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
        assert.ok(emphasis.queryByRole('combobox', { name: 'sort' }) === null, 'a field stands in its own group only');
        assert.ok(within(group('Order')).getByRole('combobox', { name: 'sort' }));
        assert.ok(input('badge').closest('[role="group"]') === null, 'a field of no group stands under no heading');
    });
});

describe('what may open under an item', () => {
    it('is offered the shapes that open where the item stands: an item in a dropdown, nothing or a dropdown', () => {
        const tree = bar(bag({ sub: 'drop', kids: [{ id: 'inner', k: 'item', link: { k: 'none' }, sub: 'none' }] }));
        draw(partOf(tree, 'inner'), { descriptions, parts: tree.parts });

        const buttons = within(group(editorWording('editor.form.kind'))).getAllByRole('button');
        assert.deepEqual(buttons.map((button) => button.textContent), [editorWording('editor.form.none'), editorWording('editor.tree.sub.drop')]);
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
    const edit = (made: TreeEdit): void => {
        const result = applyEdit(latest.current, descriptions, made);
        if (result.ok) {
            setTree(result.tree);
        } else {
            seen.refusals.push(result.refusal);
        }
    };

    return (
        <FormRegion
            part={partOf(tree, selected)}
            descriptions={descriptions}
            parts={tree.parts}
            onBack={(): void => undefined}
            onEdit={edit}
            onField={(change): void => edit({ kind: 'setField', change })}
        />
    );
}

const drawHost = (first: Tree, selected = 'i_bags'): Seen => {
    const seen: Seen = { tree: first, refusals: [] };
    drawInPage(<Host first={first} selected={selected} seen={seen} />);

    return seen;
};

describe('changing what opens under an item, through the model', () => {
    it('hides opening width for a plain link and restores its choice in More settings', () => {
        const seen = drawHost(bar(bag({ sub: 'drop', w: 'full', kids: [] })));
        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.form.none') }));
        assert.equal(screen.queryAllByRole('combobox', { name: 'w' }).length, 0);
        assert.equal(partOf(seen.tree, 'i_bags').values['w'], 'full');
        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.tree.sub.drop') }));
        const more = group(editorWording('editor.block.more'));
        const width = within(more).getByRole('combobox', { name: 'w' });
        assert.ok(width instanceof HTMLSelectElement && width.value === 'full');
    });

    it('makes a panel of an item that opened nothing, with the columns the description starts a panel with', () => {
        const seen = drawHost(bar());

        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.tree.sub.mega') }));

        const item = partOf(seen.tree, 'i_bags');
        assert.equal(item.values['sub'], 'mega');
        assert.deepEqual(item.children.map((child) => [child.kind, child.values['w']]), [['col', 3], ['col', 9]]);
        assert.deepEqual(seen.refusals, []);
    });

    it('opens tabs at once, made from the category the item leads to', () => {
        const seen = drawHost(bar(bag({ link: { k: 'cat', id: 7 } })));

        fireEvent.click(screen.getByRole('button', { name: editorWording('editor.tree.sub.tabs') }));

        const item = partOf(seen.tree, 'i_bags');
        assert.deepEqual([item.values['sub'], item.values['src']], ['tabs', { k: 'cat', id: 7 }]);
        assert.deepEqual(item.children.map((child) => child.kind), ['col'], 'it holds the columns a panel holds');
        assert.deepEqual(seen.refusals, []);
    });
});
