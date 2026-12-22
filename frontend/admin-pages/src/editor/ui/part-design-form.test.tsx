/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The form of a part's own design, drawn from the kind's description and handed to the model as one design a change:
 * each control writes its key of the part's `ds` and nothing else, an empty value takes its key out, and the last key
 * out takes `ds` out of the part. The cases of each rule are the domain's (`own-design`, `design-fields`); what is
 * proven here is that every kind of control reaches them and that what the model takes is what the form wrote.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { editorWording } from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage } from '../../test/editor-harness.tsx';
import { designedDescriptions } from '../../test/own-design-fixtures.ts';
import type { PictureChoosing } from '../application/ports.ts';
import { applyEdit, type TreeEdit } from '../application/tree-edits.ts';
import { DEFAULT_DESIGN, type MenuDesign } from '../domain/menu-design.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { ThemeFamily } from '../domain/theme-family.ts';
import { locate, type Tree } from '../domain/tree.ts';
import { PartDesignForm } from './PartDesignForm.tsx';

afterEach(cleanup);

const descriptions: Descriptions = designedDescriptions();
const worded = (key: string): string => editorWording(key);

const family: ThemeFamily = {
    code: 'standard',
    label: 'Luma-based',
    breakpoints: [],
    barFrom: 'm',
    colours: { ink: '#333333', bar: '#ffffff', panel: '#ffffff', soft: '#6d6d6d', accent: '#c4281c' },
};

const bar = (): Tree => treeOf(storedTree([
    { id: 'sale', k: 'item', link: { k: 'none' }, sub: 'none', t: { '*': 'Sale' } },
    {
        id: 'bags',
        k: 'item',
        link: { k: 'none' },
        sub: 'mega',
        hl: true,
        ds: { bg: '#112233', px: 12 },
        kids: [
            {
                id: 'c1',
                k: 'col',
                w: 12,
                ds: { r: 24 },
                kids: [{ id: 'b1', k: 'links', ds: { h: { c: '#445566' } } }, { id: 'ban', k: 'banner' }],
            },
        ],
    },
    {
        id: 'more',
        k: 'item',
        link: { k: 'none' },
        sub: 'drop',
        kids: [{ id: 'deep', k: 'item', link: { k: 'none' }, sub: 'none' }],
    },
]));

interface Drawn {
    readonly edits: TreeEdit[];
    /** The own design the tree holds for the part now. */
    designOfPart(): StoredValue | undefined;
    valueOfField(field: string): StoredValue | undefined;
    partValues(): Readonly<Record<string, StoredValue>>;
}

const NO_PICTURES: PictureChoosing | null = null;

/** The form of one part, over a tree the test's edits go into the way the screen's do. */
function drawn(
    partId: string,
    options: { readonly pictures?: PictureChoosing | null; readonly readOnly?: boolean; readonly menu?: MenuDesign } = {}
): Drawn {
    const edits: TreeEdit[] = [];
    let current: Tree = bar();
    const hold = (tree: Tree): void => {
        current = tree;
    };
    const kindOf = (id: string) => {
        const part = locate(current.parts, id)?.part;
        const kind = part === undefined ? null : partKind(descriptions, part.kind);
        assert.ok(part !== undefined && kind !== null, `the tree holds ${id}`);

        return { part, kind };
    };
    function Host(): JSX.Element {
        const [tree, setTree] = useState<Tree>(current);
        const { part, kind } = kindOf(partId);
        void tree;

        return (
            <PartDesignForm
                part={part}
                kind={kind}
                descriptions={descriptions}
                parts={current.parts}
                menu={options.menu ?? DEFAULT_DESIGN}
                families={[family]}
                pictures={options.pictures ?? NO_PICTURES}
                onEdit={options.readOnly === true ? null : (edit): void => {
                    edits.push(edit);
                    const change = applyEdit(current, descriptions, edit);
                    assert.ok(change.ok, 'the model takes what the form wrote');
                    hold(change.tree);
                    setTree(change.tree);
                }}
            />
        );
    }
    drawInPage(<Host />);

    return {
        edits,
        designOfPart: () => kindOf(partId).part.values['ds'],
        partValues: () => kindOf(partId).part.values,
        valueOfField: (field) => kindOf(partId).part.values[field],
    };
}

/** The hex box of a colour: the one in the group of the record it stands in, else the one outside every record. */
const box = (name: string, record?: string): HTMLInputElement => {
    const found = record === undefined
        ? screen.getAllByRole('textbox', { name }).filter((one) => one.closest('[role="group"]') === null)
        : within(screen.getByRole('group', { name: record })).getAllByRole('textbox', { name });
    const [only, ...others] = found;
    assert.ok(only instanceof HTMLInputElement && others.length === 0, `one box named ${name}`);

    return only;
};

/** The list of a size or a spacing: the one in the group of the record it stands in, else the one outside every record. */
const list = (name: string, record?: string): HTMLElement => {
    const found = record === undefined
        ? screen.getAllByRole('combobox', { name }).filter((one) => one.closest('[role="group"]') === null)
        : within(screen.getByRole('group', { name: record })).getAllByRole('combobox', { name });
    const [only, ...others] = found;
    assert.ok(only !== undefined && others.length === 0, `one list named ${name}`);

    return only;
};

const typed = (name: string, text: string, record?: string): void =>
    void fireEvent.input(box(name, record), { target: { value: text } });

const chosen = (group: string, option: string): void => {
    const pressed = within(screen.getByRole('group', { name: group })).getByRole('button', { name: option });
    fireEvent.click(pressed);
};

const isPressed = (group: string, option: string): boolean =>
    within(screen.getByRole('group', { name: group })).getByRole('button', { name: option }).getAttribute('aria-pressed') === 'true';

describe('a colour of the design', () => {
    it('is written under its own key when a hex colour is typed, and takes every other key as it was', () => {
        const form = drawn('bags');

        typed('Background on hover', '#A13A1C');

        assert.deepEqual(form.designOfPart(), { bg: '#112233', px: 12, bgh: '#a13a1c' });
    });

    it('says what empty means in the field and is applied only once it is a colour, with the reason beside it until then', () => {
        const form = drawn('sale');

        assert.equal(box('Background').placeholder, worded('editor.partDesign.none'));
        typed('Background', '#a13');
        assert.ok(screen.getByText(worded('editor.partDesign.hexInvalid')));
        assert.equal(form.edits.length, 0);
        typed('Background', '#a13a1c');
        assert.equal(screen.queryByText(worded('editor.partDesign.hexInvalid')), null);
        assert.equal(form.edits.length, 1);
    });

    it('is cleared by the button that says what it goes back to, and by an empty box', () => {
        const form = drawn('bags');
        fireEvent.click(screen.getByRole('button', { name: /editor.partDesign.backTo/ }));
        assert.deepEqual(form.designOfPart(), { px: 12 });

        typed('Background', '#445566');
        typed('Background', '');
        assert.deepEqual(form.designOfPart(), { px: 12 });
    });

    it('is the last key out of the design, which takes `ds` out of the part', () => {
        const form = drawn('c1');
        chosen('Corners', worded('editor.partDesign.square'));

        assert.equal(form.designOfPart(), undefined);
        assert.equal('ds' in form.partValues(), false);
    });
});

describe('a size and a spacing', () => {
    it('first offer the menu’s own, with what that is in pixels, and write the number chosen', () => {
        const form = drawn('sale');
        const size = screen.getByRole('combobox', { name: 'Size' });

        assert.ok(within(size).getByText(/editor\.partDesign\.menusPixels 12\.5/));
        fireEvent.change(size, { target: { value: '14' } });
        assert.deepEqual(form.designOfPart(), { fs: 14 });
        fireEvent.change(size, { target: { value: '' } });
        assert.equal(form.designOfPart(), undefined);
    });

    it('count the menu’s padding as 12 once the item has a background of its own', () => {
        drawn('bags');

        assert.ok(within(list('Padding at the sides')).getByText(/menusPixels 12/));
    });
});

describe('the weight and the letters', () => {
    it('are segmented, the menu’s own first, and write the weight as a number and the letters as the word', () => {
        const form = drawn('sale');

        assert.ok(isPressed('Weight', worded('editor.partDesign.menus')));
        chosen('Weight', 'Semibold');
        chosen('Letters', 'As typed');
        assert.deepEqual(form.designOfPart(), { fw: 600, tt: 'typed' });
        chosen('Weight', worded('editor.partDesign.menus'));
        assert.deepEqual(form.designOfPart(), { tt: 'typed' });
    });
});

describe('the corners', () => {
    it('are square, soft or round, and round is the pill for an item and 16 for a box', () => {
        const item = drawn('sale');
        chosen('Corners', worded('editor.partDesign.round'));
        assert.deepEqual(item.designOfPart(), { r: 999 });
        cleanup();

        const column = drawn('c1');
        chosen('Corners', worded('editor.partDesign.soft'));
        assert.deepEqual(column.designOfPart(), { r: 6 });
        chosen('Corners', worded('editor.partDesign.round'));
        assert.deepEqual(column.designOfPart(), { r: 16 });
        chosen('Corners', worded('editor.partDesign.square'));
        assert.equal(column.designOfPart(), undefined);
    });

    it('show a box’s stored value above 16 as round', () => {
        drawn('c1');

        assert.ok(isPressed('Corners', worded('editor.partDesign.round')));
    });
});

describe('the title of an item', () => {
    it('is the menu’s until the item sets a colour or is highlighted', () => {
        drawn('sale');

        assert.ok(isPressed(worded('editor.partDesign.title'), worded('editor.partDesign.menus')));
        assert.equal(screen.queryByRole('textbox', { name: 'Its own colour' }), null);
    });

    it('is the accent for a highlighted item, never by a colour the engine would refuse', () => {
        const form = drawn('bags');

        assert.ok(isPressed(worded('editor.partDesign.title'), worded('editor.partDesign.accent')));
        chosen(worded('editor.partDesign.title'), worded('editor.partDesign.own'));
        assert.deepEqual(form.designOfPart(), { bg: '#112233', px: 12, c: '#333333' });
        assert.ok(box('Its own colour'));
        chosen(worded('editor.partDesign.title'), worded('editor.partDesign.accent'));
        assert.deepEqual(form.designOfPart(), { bg: '#112233', px: 12 });
        assert.equal(form.valueOfField('hl'), true);
    });

    it('goes back to the menu’s by taking the colour out and the highlight off in the one change', () => {
        const form = drawn('bags');

        chosen(worded('editor.partDesign.title'), worded('editor.partDesign.menus'));

        assert.equal(form.valueOfField('hl'), false);
        assert.equal(form.edits.length, 1);
    });
});

describe('what stands beside the title', () => {
    it('is nothing until an icon is chosen, which starts with the first of the shop’s icons', () => {
        const form = drawn('sale');

        assert.ok(isPressed(worded('editor.partDesign.beside'), worded('editor.partDesign.nothing')));
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.anIcon'));

        assert.deepEqual(form.designOfPart(), { ic: { k: 'icon', v: 'local_offer' } });
        assert.ok(screen.getByRole('button', { name: 'local offer' }).getAttribute('aria-pressed') === 'true');
    });

    it('takes the icon from the grid, names each button by the icon’s name, and goes where it is told', () => {
        const form = drawn('sale');
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.anIcon'));

        fireEvent.click(screen.getByRole('button', { name: 'star' }));
        chosen(worded('editor.partDesign.where'), worded('editor.partDesign.aboveIt'));

        assert.deepEqual(form.designOfPart(), { ic: { k: 'icon', v: 'star', pos: 'above' } });
        assert.ok(screen.getByText(worded('editor.partDesign.whereHelp')));
    });

    it('is taken out whole by Nothing', () => {
        const form = drawn('sale');
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.anIcon'));
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.nothing'));

        assert.equal(form.designOfPart(), undefined);
    });

    it('is a picture the admin chooses in the gallery, written once chosen, and nothing while the gallery is closed', async () => {
        const answers: (string | null)[] = [null, 'wysiwyg/menu/sale.jpg'];
        const pictures: PictureChoosing = { choose: () => Promise.resolve(answers.shift() ?? null) };
        const form = drawn('sale', { pictures });
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.aPicture'));
        assert.equal(form.designOfPart(), undefined, 'a picture is not written before there is one');

        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }));
        await waitFor(() => assert.equal(
            screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }).getAttribute('aria-busy'),
            null
        ));
        assert.equal(form.designOfPart(), undefined, 'a closed gallery changes nothing');

        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }));
        await waitFor(() => assert.deepEqual(form.designOfPart(), { ic: { k: 'img', v: 'wysiwyg/menu/sale.jpg' } }));
        assert.ok(screen.getByText('wysiwyg/menu/sale.jpg'));
        assert.ok(screen.getByText(worded('editor.partDesign.pictureHelp')));
    });

    it('leaves the control free once the gallery is closed, while the file may still be on its way', async () => {
        const pictures: PictureChoosing = {
            choose: (_signal, closed) => {
                closed();

                return new Promise(() => undefined);
            },
        };
        drawn('sale', { pictures });
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.aPicture'));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }));

        await waitFor(() => assert.equal(
            screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }).getAttribute('aria-busy'),
            null
        ));
    });

    it('cannot be chosen where the admin has no gallery, and says why', () => {
        drawn('sale', { pictures: null });
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.aPicture'));

        assert.ok(screen.getByText(worded('editor.partDesign.pictureNotHere')));
        assert.equal(screen.queryByRole('button', { name: worded('editor.partDesign.choosePicture') }), null);
    });

    it('says so when the gallery could not be opened, and writes nothing', async () => {
        const form = drawn('sale', { pictures: { choose: () => Promise.reject(new Error('no module')) } });
        chosen(worded('editor.partDesign.beside'), worded('editor.partDesign.aPicture'));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.choosePicture') }));

        await waitFor(() => assert.ok(screen.getByRole('alert')));
        assert.equal(form.designOfPart(), undefined);
    });
});

describe('the groups of a design', () => {
    it('show the panel of a top item that opens one, and not of an item that opens nothing or stands in a dropdown', () => {
        drawn('bags');
        assert.ok(box('Background', 'Its panel'), 'the panel has a background of its own');
        assert.ok(screen.getByRole('combobox', { name: 'Between the columns' }));
        cleanup();

        drawn('sale');
        assert.equal(screen.queryByRole('combobox', { name: 'Between the columns' }), null);
        cleanup();

        drawn('deep');
        assert.equal(screen.queryByRole('combobox', { name: 'Between the columns' }), null);
    });

    it('write a record’s keys inside it', () => {
        const form = drawn('bags');

        fireEvent.change(list('Between the columns', 'Its panel'), { target: { value: '24' } });

        assert.deepEqual(form.designOfPart(), { bg: '#112233', px: 12, panel: { gap: 24 } });
    });

    it('give a banner its corners alone, with the note that says why', () => {
        drawn('ban');

        assert.ok(screen.getByRole('group', { name: 'Corners' }));
        assert.equal(screen.queryByRole('textbox', { name: 'Background' }), null);
        assert.ok(screen.getByText(worded('editor.partDesign.bannerNote')));
    });

    it('write the box’s padding of a column, and a block’s heading colour inside its heading', () => {
        const column = drawn('c1');
        fireEvent.change(screen.getByRole('combobox', { name: worded('editor.partDesign.padding') }), { target: { value: '16' } });
        assert.deepEqual(column.designOfPart(), { r: 24, px: 16 });
        cleanup();

        const block = drawn('b1');
        typed('Colour', '#abcdef', 'Heading');
        assert.deepEqual(block.designOfPart(), { h: { c: '#abcdef' } });
    });

    it('write a flag as true and take it out for false', () => {
        const column = drawn('c1');
        fireEvent.click(screen.getByRole('switch', { name: 'A line before it' }));
        assert.deepEqual(column.designOfPart(), { r: 24, line: true });
        fireEvent.click(screen.getByRole('switch', { name: 'A line before it' }));
        assert.deepEqual(column.designOfPart(), { r: 24 });
    });
});

describe('the end of a part’s design', () => {
    it('lists what the part sets, and removes the design with the button', () => {
        const form = drawn('bags');

        assert.ok(screen.getByText(/editor\.partDesign\.ownEnd/));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.partDesign.remove') }));

        assert.equal(form.designOfPart(), undefined);
        assert.ok(screen.getByText(worded('editor.partDesign.nothingOwn')));
        assert.equal(screen.queryByRole('button', { name: worded('editor.partDesign.remove') }), null);
        assert.equal(form.valueOfField('hl'), true, 'the highlight is the part’s and stays');
    });
});

describe('a part the admin may only look at', () => {
    it('shows its design and offers no way to change it', () => {
        drawn('bags', { readOnly: true });

        assert.equal(box('Background').disabled, true);
        assert.equal(screen.getByRole('combobox', { name: 'Size' }).hasAttribute('disabled'), true);
        assert.equal(isPressed('Corners', worded('editor.partDesign.square')), true);
        assert.equal(screen.queryByRole('button', { name: worded('editor.partDesign.remove') }), null);
    });
});
