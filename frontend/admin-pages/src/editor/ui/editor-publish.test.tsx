/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Making a menu live from the editor, through the real screen: who is offered it, what the drawer says will happen
 * before it happens, what is published, and what the screen says about each answer.
 *
 * Only an admin whose role may publish is offered it. What goes live is a stored version, so a change the server has
 * not got is saved first, and the drawer opens on what the shop then has.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { RequestError } from '@hryvinskyi/admin-ui';
import {
    campaignVersion,
    DRAFT_REVISION,
    draftVersion,
    editorData,
    editorWording,
    headerTakeover,
    readOnlyData,
    storedBar,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor, type ReadWith } from '../../test/editor-harness.tsx';
import { startingDesign } from '../../test/draft-fixtures.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import { withChoice } from '../domain/menu-design.ts';
import type { StoredValue } from '../domain/stored-values.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

/** Since when a publish of these tests is live, as the shop says it. */
const LIVE_FROM = { at: '2026-12-22 01:45:14', date: '21 Dec', day: 'Mon 21 Dec', time: '17:45' };

const titled = (id: string, title: string): StoredValue =>
    ({ id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub: 'none' });

/** The control that opens the drawer, which is drawn only for an admin whose role may publish. */
const offer = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.publish.open') });

/** The control that asks for the draft to be saved now. */
const saving = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.save.draft') });

/** The open drawer that asks before publishing. */
const drawer = (): HTMLElement => screen.getByRole('dialog', { name: /^editor\.publish\.(title|regular) / });

/** Opens the drawer of a menu whose draft the server has. */
async function askToPublish(data: unknown, settings: ReadWith = {}): Promise<DrawnEditor> {
    const editor = drawEditor(data);
    await editor.read(treeOf(storedBar()), undefined, { changed: 1, ...settings });
    fireEvent.click(offer());
    await waitFor(() => assert.ok(drawer()));

    return editor;
}

/** Drags a part of the bar to a place of the bar, which leaves the screen with a change the server has not got. */
async function dragTo(part: string, index: number): Promise<void> {
    const row = document.querySelector<HTMLElement>(`[data-part-id="${part}"]`);
    assert.ok(row, `the row of ${part} is drawn`);
    fireEvent.dragStart(row);
    const slot = (): HTMLElement => {
        const found = document.querySelector<HTMLElement>(
            `[data-slot-parent=""][data-slot-index="${String(index)}"]`
        );
        if (found === null) {
            throw new Error(`No place ${String(index)} of the bar is drawn`);
        }

        return found;
    };
    await waitFor(() => assert.ok(slot()));
    fireEvent.dragOver(slot());
    fireEvent.drop(slot());
}

describe('an admin whose role may not publish', () => {
    it('is offered to ask for it in its place', async () => {
        const editor = drawEditor(editorData({ may: { change: true, publish: false } }));

        await editor.read(treeOf(storedBar()));

        assert.ok(screen.getByRole('button', { name: worded('editor.publish.ask') }));
        assert.ok(screen.queryByRole('button', { name: worded('editor.publish.open') }) === null);
    });

    it('is offered neither when they may not change the menu', async () => {
        const editor = drawEditor(readOnlyData());

        await editor.read(treeOf(storedBar()));

        for (const key of ['editor.publish.open', 'editor.publish.ask', 'editor.save.draft']) {
            assert.ok(screen.queryByRole('button', { name: worded(key) }) === null, key);
        }
    });
});

describe('the drawer that asks before the menu is made live', () => {
    it('names every store view whose header will show this menu, and the menu that loses one', async () => {
        const editor = await askToPublish(editorData({
            headers: [headerTakeover(1), headerTakeover(2, { id: 9, name: 'Trade menu' })],
        }));

        const asked = drawer();
        assert.ok(
            within(asked).getByText('editor.publish.header.takes English %2 %3'),
            'a store view whose header nothing else holds is named on its own'
        );
        assert.ok(
            within(asked).getByText('editor.publish.header.takesFrom Deutsch Trade menu %3'),
            'a store view another menu holds names that menu, which loses it'
        );
        assert.ok(within(asked).getByText(worded('schedule.nowHelp')), 'and when the change reaches visitors');
        assert.equal(editor.publishes(), 0, 'nothing is published by asking');
        assert.ok(saving().disabled, 'there is nothing to save, so the saving is not offered');
        assert.deepEqual([...editor.missing], [], 'every phrase the drawer asked for is one the page ships');
        assert.deepEqual(editor.errors, []);
    });

    it('says so when the menu is shown by hand, and names no change of a header it holds already', async () => {
        await askToPublish(editorData({ headers: [] }), { placement: { place: 'manual', storeIds: [1] } });
        assert.ok(within(drawer()).getByText(worded('editor.publish.noHeaders')));
        cleanup();

        await askToPublish(editorData({ headers: [] }));
        assert.equal(within(drawer()).queryByText(worded('editor.publish.noHeaders')), null);
        assert.equal(within(drawer()).queryByText(worded('editor.publish.headers')), null);
    });

    it('says how many of the shop’s categories a first publish shows', async () => {
        const editor = drawEditor(editorData({ live: null, topCategories: 6 }));
        await editor.read(treeOf(storedTree([{
            id: 'all', k: 'cats', root: { k: 'root' }, rest: true, depth: 2, sort: 'pos', hideEmpty: true,
        }])));

        fireEvent.click(offer());

        assert.ok(within(drawer()).getByText('schedule.initial.other 6 %2 %3'));
    });

    it('publishes nothing when it is left', async () => {
        const editor = await askToPublish(editorData({ headers: [headerTakeover(1)] }));

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.cancel') }));

        await waitFor(() => assert.ok(screen.queryByRole('dialog') === null, 'the drawer is gone'));
        assert.equal(editor.publishes(), 0);
    });
});

describe('what the drawer says will change beside the headers', () => {
    const leftAligned = (): ReadWith => ({ design: withChoice(startingDesign(), 'align', 'left') });

    it('names the Design when the draft’s differs from the live one, and not the placement, which does not', async () => {
        await askToPublish(editorData(), leftAligned());

        assert.ok(within(drawer()).getByText(worded('editor.publish.design')));
        assert.equal(within(drawer()).queryByText(worded('editor.publish.placement')), null);
    });

    it('names neither for a menu never published, which has nothing live to compare with', async () => {
        await askToPublish(editorData({ live: null }), { ...leftAligned(), placement: { place: 'manual', storeIds: [1] } });

        assert.ok(
            within(drawer()).getByText('editor.publish.subtitle Main menu English %3'),
            'the drawer is the one of this draft, which goes to English alone'
        );
        assert.equal(within(drawer()).queryByText(worded('editor.publish.design')), null);
        assert.equal(within(drawer()).queryByText(worded('editor.publish.placement')), null);
    });

    it('names the Design no more once the draft holding it is live', async () => {
        const editor = await askToPublish(editorData(), leftAligned());
        assert.ok(within(drawer()).getByText(worded('editor.publish.design')), 'it is named before the publish');
        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));
        await editor.answerPublish({ kind: 'published', version: 1004, liveFrom: LIVE_FROM });

        fireEvent.click(offer());
        await waitFor(() => assert.ok(drawer()));

        assert.equal(within(drawer()).queryByText(worded('editor.publish.design')), null);
    });

    it('names the headers the last accepted save said a publish would take, not the ones the page opened with', async () => {
        const editor = drawEditor(editorData({ headers: [] }));
        await editor.read(treeOf(storedBar()));
        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.design') }));
        fireEvent.click(screen.getByRole('switch', { name: worded('editor.design.bottom') }));
        editor.time.advance(SAVE_AFTER_MS);
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [{ storeId: 2, heldBy: { id: 9, name: 'Trade menu' } }] });

        fireEvent.click(offer());
        await waitFor(() => assert.ok(drawer()));

        assert.ok(within(drawer()).getByText('editor.publish.header.takesFrom Deutsch Trade menu %3'));
    });

    it('offers to take back a header another menu took, though nothing in the draft changed', async () => {
        await askToPublish(editorData({ headers: [headerTakeover(2)] }), { changed: 0 });

        assert.ok(!within(drawer()).getByRole<HTMLButtonElement>('button', { name: worded('editor.publish.confirm') }).disabled);
    });

    it('says under its title which menu goes live and in which store views', async () => {
        await askToPublish(editorData());

        assert.ok(within(drawer()).getByText('editor.publish.subtitle Main menu English and Deutsch %3'));
    });
});

describe('a publish the engine accepts', () => {
    it('is asked for once with its note, and says where the menu is live and which campaign carries the changes', async () => {
        const editor = await askToPublish(editorData({ versions: [draftVersion(), campaignVersion()] }));
        fireEvent.input(within(drawer()).getByLabelText(worded('schedule.note')), { target: { value: 'Bags first' } });

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));

        assert.deepEqual(editor.published, [{ revision: DRAFT_REVISION, note: 'Bags first', at: undefined }]);
        await editor.answerPublish({ kind: 'published', version: 1004, liveFrom: LIVE_FROM });
        assert.ok(screen.getByText('editor.publish.publishedWithOne English and Deutsch Black Friday %3'));
        assert.ok(screen.getByText(/^editor\.version\.line\.live(This)?Today .*17:45/), 'the time is the shop’s, not this computer’s');
        assert.deepEqual([...editor.missing], [], 'every phrase the screen asked for is one the page ships');
        fireEvent.click(screen.getByRole('button', { name: 'kit.strip.dismiss' }));
        assert.equal(screen.queryByText(/^editor\.publish\.published/), null);
        assert.deepEqual(editor.errors, []);
    });

    it('says so to an admin whose role may publish the menu but not change it', async () => {
        const editor = await askToPublish(editorData({ may: { change: false, publish: true } }));

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));
        await editor.answerPublish({ kind: 'published', version: 4, liveFrom: LIVE_FROM });

        assert.ok(screen.getByText('editor.publish.published English and Deutsch %2 %3'));
    });
});

describe('a publish the engine refuses', () => {
    it('reads as the reason the engine gave, not as a failure of the request', async () => {
        const editor = await askToPublish(editorData({ headers: [headerTakeover(1)] }));
        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));

        await editor.answerPublish({ kind: 'nothingToPublish' });

        assert.ok(screen.getByText(worded('editor.publish.nothingToPublish')));
        assert.ok(
            screen.queryByText(worded('editor.publish.failed')) === null,
            'a refusal of the engine is not reported as a request that failed'
        );
        assert.deepEqual(editor.errors, [], 'and it is an outcome, not a fault to report');
    });

    it('says the menu could not be published when the request itself failed', async () => {
        const editor = await askToPublish(editorData({ headers: [headerTakeover(1)] }));
        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));

        await editor.failPublish(new RequestError('timeout'));

        assert.ok(screen.getByText(worded('editor.publish.failed')));
    });
});

describe('a draft with a change the server has not got', () => {
    const changed = async (): Promise<DrawnEditor> => {
        const editor = drawEditor(editorData());
        const bar = treeOf(storedTree([titled('a', 'Bags'), titled('b', 'Sale'), titled('c', 'Shoes')]));
        await editor.read(bar, undefined, { changed: 1 });
        await dragTo('c', 0);
        await waitFor(() => assert.ok(screen.getByText(worded('editor.save.unsaved'))));

        return editor;
    };

    it('is saved first, and the drawer opens on the draft the shop then has', async () => {
        const editor = await changed();

        fireEvent.click(offer());

        assert.deepEqual(editor.saves.map((save) => save.tree.parts.map((part) => part.id)), [['c', 'a', 'b']]);
        assert.ok(screen.queryByRole('dialog') === null, 'nothing is asked before the shop has the draft');
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
        await waitFor(() => assert.ok(drawer()));
        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));
        assert.equal(editor.published[0]?.revision, 5);
    });

    it('opens no drawer when the save is refused, and says what stops it until that is dismissed', async () => {
        const editor = await changed();
        fireEvent.click(offer());

        await editor.answerSave({ kind: 'refusedTree', path: 'kids[0]' });

        await waitFor(() => assert.ok(screen.getByText(worded('editor.publish.blocked'))));
        assert.ok(screen.queryByRole('dialog') === null);
        assert.ok(screen.getByText(/^editor\.save\.refusedTree/));
        assert.ok(!offer().disabled, 'the person may ask again once they mended it');
        for (const one of screen.getAllByRole('button', { name: 'kit.strip.dismiss' })) fireEvent.click(one);
        assert.equal(screen.queryByText(worded('editor.publish.blocked')), null);
        assert.equal(screen.queryByText(/^editor\.save\.refusedTree/), null);
    });
});
