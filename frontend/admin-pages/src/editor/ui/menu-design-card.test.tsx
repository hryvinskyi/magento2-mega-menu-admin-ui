/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Design of the menu, through the real screen: each of its controls writes its own key of the Design, which
 * leaves the screen with a change to save and is carried by the next save; a colour typed that is no hex value is
 * said to be one and changes nothing; and the note under the accent reads its contrast on the theme's bar, as an
 * error once text of a menu's size can no longer be read there.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, within } from '@testing-library/preact';
import { editorData, editorWording, lumaFamily, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';
import { startingDesign } from '../../test/draft-fixtures.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { MenuDesign } from '../domain/menu-design.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

/** The words of a phrase with its first placeholders filled, as the test page words it. */
const wordedWith = (key: string, ...values: readonly string[]): string =>
    values.reduce((line, value, index) => line.replace(`%${String(index + 1)}`, value), worded(key));

/** The editor open on the Design tab, nothing picked. */
async function onDesign(data: unknown = editorData()): Promise<DrawnEditor> {
    const editor = drawEditor(data);
    await editor.read(treeOf(storedBar()));
    fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.design') }));

    return editor;
}

/** The option of a segmented control, found by the control's name and its own. */
const option = (group: string, label: string): HTMLElement =>
    within(screen.getByRole('group', { name: group })).getByRole('button', { name: label });

/** The Design the next save carries, once the wait after the last change is over. */
function nextSaved(editor: DrawnEditor): MenuDesign {
    editor.time.advance(SAVE_AFTER_MS);
    const save = editor.saves.at(-1);
    assert.ok(save !== undefined, 'a save went out');

    return save.design;
}

const hexInput = (): HTMLElement => screen.getByLabelText(worded('editor.design.accentHex'));

describe('a choice made on the Design of the menu', () => {
    const choices: readonly (readonly [string, () => HTMLElement, Partial<MenuDesign>])[] = [
        ['the alignment', () => option(worded('editor.design.align'), worded('editor.design.alignLeft')), { align: 'left' }],
        ['the letters', () => option(worded('editor.design.letters'), worded('editor.design.asTyped')), { caps: false }],
        ['what opens a submenu', () => option(worded('editor.design.trigger'), worded('editor.design.click')), { trigger: 'click' }],
        ['how it appears', () => option(worded('editor.design.animation'), worded('editor.design.shift')), { anim: 'shift' }],
        ['a submenu on phones', () => option(worded('editor.design.mobile'), worded('editor.design.accordion')), { mobile: 'accordion' }],
        ['the bottom bar', () => screen.getByRole('switch', { name: worded('editor.design.bottom') }), { bottom: true }],
        ['when pictures load', () => option(worded('editor.design.pictures'), worded('editor.design.picturesPage')), { images: 'page' }],
        ['when submenus load', () => option(worded('editor.design.submenus'), worded('editor.design.submenusNeeded')), { submenus: 'needed' }],
        ['the screen the bar starts from', () => option(worded('editor.design.barFrom'), wordedWith('editor.design.breakpoint', 'l', '1024')), { from: { standard: 'l' } }],
        ['a named accent', () => screen.getByRole('button', { name: 'Saddle' }), { hl: '#7a4b1f' }],
    ];

    for (const [what, control, written] of choices) {
        it(`for ${what} leaves a change to save, which the next save carries`, async () => {
            const editor = await onDesign();

            fireEvent.click(control());

            assert.ok(screen.getByText(worded('editor.save.unsaved')), 'the screen says it holds a change');
            assert.deepEqual(nextSaved(editor), { ...startingDesign(), ...written });
            assert.equal(editor.saves.length, 1);
        });
    }

    it('of the theme family’s own breakpoint leaves the family out of the Design, as a choice of nothing', async () => {
        const editor = await onDesign();
        const own = (): HTMLElement => option(worded('editor.design.barFrom'), wordedWith('editor.design.breakpoint', 'm', '768'));
        assert.equal(own().getAttribute('aria-pressed'), 'true', 'the family’s own is what a Design that chooses none shows');

        fireEvent.click(option(worded('editor.design.barFrom'), wordedWith('editor.design.breakpoint', 'l', '1024')));
        assert.equal(nextSaved(editor).from['standard'], 'l');
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
        fireEvent.click(own());

        assert.deepEqual(nextSaved(editor).from, {});
    });
});

describe('a colour typed as a hex value', () => {
    it('is the accent once it is one, in lower case', async () => {
        const editor = await onDesign();

        fireEvent.input(hexInput(), { target: { value: '#2F5D50' } });

        assert.equal(nextSaved(editor).hl, '#2f5d50');
    });

    it('that is no hex value says so, and changes nothing', async () => {
        const editor = await onDesign();

        fireEvent.input(hexInput(), { target: { value: '#2f5d5' } });

        assert.ok(screen.getByText(worded('editor.design.accentInvalid')));
        assert.equal(screen.queryByText(worded('editor.save.unsaved')), null, 'the screen holds no change');
        editor.time.advance(SAVE_AFTER_MS);
        assert.deepEqual(editor.saves, []);
    });

    it('left empty is the theme’s own accent, and says so', async () => {
        const editor = await onDesign();
        fireEvent.click(screen.getByRole('button', { name: 'Saddle' }));

        fireEvent.input(hexInput(), { target: { value: '' } });

        assert.ok(screen.getByText(worded('editor.design.accentEmpty')));
        assert.equal(hexInput().getAttribute('placeholder'), '#c4281c', 'the colour that shows instead');
        assert.equal(screen.getByRole('button', { name: worded('editor.design.themeAccent') }).getAttribute('aria-pressed'), 'true');
        editor.time.advance(SAVE_AFTER_MS);
        assert.deepEqual(editor.saves, []);
        assert.equal(screen.queryByText(worded('editor.save.unsaved')), null, 'the Design is the one that was read again');
    });
});

describe('the note on the accent’s contrast', () => {
    it('reads the ratio of the theme’s accent on the theme’s bar, as a note', async () => {
        await onDesign();

        assert.ok(screen.getByText(wordedWith('editor.design.contrastOk', '5.7')));
        assert.equal(screen.queryByText(wordedWith('editor.design.contrastLow', '5.7')), null);
    });

    it('turns into an error for an accent too light to read on the bar', async () => {
        await onDesign();

        fireEvent.click(screen.getByRole('button', { name: 'Apricot' }));

        const error = screen.getByRole('alert');
        assert.ok(within(error).getByText(wordedWith('editor.design.contrastLow', '2.7')));
    });
});

describe('when a panel’s pictures load', () => {
    it('shows the store’s own setting as chosen while the Design leaves it to the store', async () => {
        await onDesign(editorData({ pictureLoading: 'page' }));

        assert.equal(
            option(worded('editor.design.pictures'), worded('editor.design.picturesPage')).getAttribute('aria-pressed'),
            'true',
        );
    });
});

describe('when the submenus reach the page', () => {
    for (const [moment, chosen, linksInPage] of [['page', 'submenusPage', true], ['needed', 'submenusNeeded', false]] as const) {
        it(`follows the store’s “${moment}” until the menu chooses, and says of the links what is true then`, async () => {
            await onDesign(editorData({ submenuLoading: moment }));

            assert.equal(option(worded('editor.design.submenus'), worded(`editor.design.${chosen}`)).getAttribute('aria-pressed'), 'true');
            assert.equal(screen.queryByText(worded('editor.design.picturesHelp')) !== null, linksInPage);
            assert.equal(screen.queryByText(worded('editor.design.submenusNeededHelp')) !== null, !linksInPage);
        });
    }
});

describe('store views of two theme families', () => {
    const otherFamily = {
        ...lumaFamily(),
        code: 'hyva',
        label: 'Hyvä-based',
        breakpoints: [{ name: 'md', width: 768 }, { name: 'lg', width: 1024 }, { name: 'xl', width: 1280 }],
        barFrom: 'lg',
    };
    const twoFamilies = (): unknown => editorData({
        families: [lumaFamily(), otherFamily],
        stores: [
            { id: 1, name: 'English', family: 'standard', heldBy: null, today: '2026-12-10', code: 'en', locale: 'en_GB', isDefault: true },
            { id: 2, name: 'Deutsch', family: 'hyva', heldBy: null, today: '2026-12-10', code: 'de', locale: 'de_DE', isDefault: false },
        ],
    });

    it('choose where the bar starts for each family, each written to its own family', async () => {
        const editor = await onDesign(twoFamilies());

        fireEvent.click(option(
            wordedWith('editor.design.barFromFamily', 'Hyvä-based'),
            wordedWith('editor.design.breakpoint', 'xl', '1280'),
        ));

        assert.deepEqual(nextSaved(editor).from, { hyva: 'xl' });
        assert.ok(option(
            wordedWith('editor.design.barFromFamily', 'Luma-based'),
            wordedWith('editor.design.breakpoint', 'm', '768'),
        ).getAttribute('aria-pressed') === 'true', 'the other family keeps its own');
    });
});
