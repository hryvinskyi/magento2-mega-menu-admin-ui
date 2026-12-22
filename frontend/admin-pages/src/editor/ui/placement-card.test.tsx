/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the menu is shown, through the real screen: the place and the store views chosen are carried by the next
 * save; a menu placed by hand says how a widget or a layout names it; a store view whose header another menu holds
 * cannot be switched on for the header, and says which menu holds it; and the way back leads to the part that was
 * picked before the tab changed.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen } from '@testing-library/preact';
import { editorData, editorWording, storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor, type ReadWith } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { Placement } from '../domain/placement.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const wordedWith = (key: string, ...values: readonly string[]): string =>
    values.reduce((line, value, index) => line.replace(`%${String(index + 1)}`, value), worded(key));

const tab = (key: string): HTMLElement => screen.getByRole('button', { name: worded(key) });

/** The editor open on the Placement tab, its draft read with `settings`. */
async function onPlacement(data: unknown = editorData(), settings: ReadWith = {}): Promise<DrawnEditor> {
    const editor = drawEditor(data);
    await editor.read(treeOf(storedBar()), undefined, settings);
    fireEvent.click(tab('editor.tabs.place'));

    return editor;
}

/** The placement the next save carries, once the wait after the last change is over. */
function nextSaved(editor: DrawnEditor): Placement {
    editor.time.advance(SAVE_AFTER_MS);
    const save = editor.saves.at(-1);
    assert.ok(save !== undefined, 'a save went out');

    return save.placement;
}

const byHand = (): HTMLElement => screen.getByRole('radio', { name: new RegExp(worded('editor.placement.manual')) });

const storeSwitch = (name: string): HTMLElement => screen.getByRole('switch', { name });

/** The store views of the fixtures, the second one's header held by another menu. */
const heldGerman = (): unknown => editorData({
    stores: [
        { id: 1, name: 'English', family: 'standard', heldBy: null, today: '2026-12-10', code: 'en', locale: 'en_GB', isDefault: true },
        {
            id: 2,
            name: 'Deutsch',
            family: 'standard',
            heldBy: { id: 9, name: 'Trade menu' },
            today: '2026-12-10',
            code: 'de',
            locale: 'de_DE',
            isDefault: false,
        },
    ],
});

/** A draft in the header of the one store view whose header no other menu holds. */
const inEnglishHeader: ReadWith = { placement: { place: 'header', storeIds: [1] } };

describe('choosing where the menu is shown', () => {
    it('carries the place chosen to the next save', async () => {
        const editor = await onPlacement();

        fireEvent.click(byHand());

        assert.deepEqual(nextSaved(editor), { place: 'manual', storeIds: [1, 2] });
    });

    it('carries the store views switched on to the next save', async () => {
        const editor = await onPlacement();

        fireEvent.click(storeSwitch('English'));

        assert.deepEqual(nextSaved(editor), { place: 'header', storeIds: [2] });
    });

    it('by hand says how a widget or a layout names the menu, by its code', async () => {
        await onPlacement();
        assert.equal(screen.queryByText(wordedWith('editor.placement.widgetValue', 'main-menu')), null, 'not for the header');

        fireEvent.click(byHand());

        assert.ok(screen.getByText(wordedWith('editor.placement.widgetValue', 'main-menu')));
        assert.ok(screen.getByText(wordedWith('editor.placement.widgetHelp', 'main-menu')));
    });
});

describe('a store view whose header another menu holds', () => {
    it('is off and cannot be switched on for the header, and names the menu that holds it', async () => {
        await onPlacement(heldGerman(), inEnglishHeader);

        const german = storeSwitch('Deutsch');

        assert.equal(german.getAttribute('aria-checked'), 'false');
        assert.ok(german.hasAttribute('disabled'), 'it cannot be switched');
        assert.ok(screen.getByText(wordedWith('editor.placement.taken', 'Luma-based', 'Trade menu')));
    });

    it('is on where the draft asks for it, says that publishing takes it, and may be given up and asked for again', async () => {
        const editor = await onPlacement(heldGerman(), { placement: { place: 'header', storeIds: [1, 2] } });

        assert.equal(storeSwitch('Deutsch').getAttribute('aria-checked'), 'true');
        assert.ok(screen.getByText(wordedWith('editor.placement.takes', 'Luma-based', 'Trade menu')));
        fireEvent.click(storeSwitch('Deutsch'));
        assert.deepEqual(nextSaved(editor), { place: 'header', storeIds: [1] });

        fireEvent.click(storeSwitch('Deutsch'));
        assert.equal(storeSwitch('Deutsch').getAttribute('aria-checked'), 'true');
    });

    it('is held by no other menu once a publish of this screen took its header', async () => {
        const editor = await onPlacement(heldGerman(), { placement: { place: 'header', storeIds: [1, 2] }, changed: 1 });
        fireEvent.click(screen.getByRole('button', { name: worded('editor.publish.open') }));
        fireEvent.click(await screen.findByRole('button', { name: worded('editor.publish.confirm') }));
        await editor.answerPublish({
            kind: 'published', version: 8, liveFrom: { at: '2026-12-22 01:45:14', date: '21 Dec', day: 'Mon 21 Dec', time: '17:45' },
        });

        assert.equal(screen.queryByText(wordedWith('editor.placement.takes', 'Luma-based', 'Trade menu')), null);
        assert.equal(screen.getAllByText(wordedWith('editor.placement.inHeader', 'Luma-based')).length, 2);
    });

    it('may be switched on for a menu placed by hand, since its header is not what is taken', async () => {
        const editor = await onPlacement(heldGerman(), inEnglishHeader);
        fireEvent.click(byHand());

        fireEvent.click(storeSwitch('Deutsch'));

        assert.deepEqual(nextSaved(editor), { place: 'manual', storeIds: [1, 2] });
    });
});

describe('the help of a store view’s switch', () => {
    it('says what each state does to the theme’s own menu', async () => {
        await onPlacement();

        assert.equal(screen.getAllByText(wordedWith('editor.placement.inHeader', 'Luma-based')).length, 2);
        fireEvent.click(storeSwitch('English'));
        assert.ok(screen.getByText(wordedWith('editor.placement.off', 'Luma-based')));
        fireEvent.click(byHand());
        assert.ok(screen.getByText(wordedWith('editor.placement.byHand', 'Luma-based')));
    });
});

describe('a part picked before the tab changed', () => {
    it('is offered as the way back, to its settings on Items', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()));
        fireEvent.click(screen.getByRole('treeitem', { name: /Sale/ }));
        fireEvent.click(tab('editor.tabs.place'));

        fireEvent.click(screen.getByRole('button', { name: wordedWith('editor.tabs.backToPart', 'Sale') }));

        assert.equal(tab('editor.tabs.items').getAttribute('aria-pressed'), 'true');
        assert.ok(screen.getByRole('heading', { name: 'Sale' }));
    });
});

describe('a placement changed and saved', () => {
    it('is named among what the publish drawer says will change', async () => {
        const editor = await onPlacement();
        fireEvent.click(byHand());
        editor.time.advance(SAVE_AFTER_MS);
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });

        fireEvent.click(screen.getByRole('button', { name: worded('editor.publish.open') }));

        assert.ok(await screen.findByText(worded('editor.publish.placement')));
    });
});
