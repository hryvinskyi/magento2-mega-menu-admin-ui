/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Making a menu live from the editor, through the real screen: who is offered it, what the drawer says will happen
 * before it happens, what is published, and what the screen says about each answer.
 *
 * Only an admin whose role may publish is offered it at all, and only while the draft on the screen is the draft the
 * server has: what is published is a stored version, so a change the server has not got could not be in it. The way
 * out of that is the saving the editor already does, asked for now rather than after its wait.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { RequestError } from '@hryvinskyi/admin-ui';
import {
    editorData,
    editorWording,
    headerTakeover,
    readOnlyData,
    storedBar,
} from '../../test/editor-document-fixtures.ts';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';
import type { StoredValue } from '../domain/stored-values.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const titled = (id: string, title: string): StoredValue =>
    ({ id, k: 'item', t: { '*': title }, link: { k: 'none' }, sub: 'none' });

/** The control that opens the drawer, which is drawn only for an admin whose role may publish. */
const offer = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.publish.open') });

/** The control that asks for the draft to be saved now. */
const saving = (): HTMLButtonElement =>
    screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.save.draft') });

/** The open drawer that asks before publishing. */
const drawer = (): HTMLElement => screen.getByRole('dialog', { name: worded('editor.publish.title') });

/** Opens the drawer of a menu whose draft the server has. */
async function askToPublish(data: unknown): Promise<DrawnEditor> {
    const editor = drawEditor(data);
    await editor.read(treeOf(storedBar()));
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
    it('is offered no publishing of the menu at all', async () => {
        const editor = drawEditor(editorData({ may: { change: true, publish: false } }));

        await editor.read(treeOf(storedBar()));

        assert.ok(
            screen.queryByRole('button', { name: worded('editor.publish.open') }) === null,
            'nothing offers an action their role would refuse'
        );
        assert.equal(editor.publishes(), 0);
    });

    it('is offered none even when they may not change the menu either', async () => {
        const editor = drawEditor(readOnlyData());

        await editor.read(treeOf(storedBar()));

        assert.ok(screen.queryByRole('button', { name: worded('editor.publish.open') }) === null);
        assert.ok(screen.queryByRole('button', { name: worded('editor.save.draft') }) === null);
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
        assert.ok(within(asked).getByText(worded('editor.publish.text')), 'and what publishing does at all');
        assert.equal(editor.publishes(), 0, 'nothing is published by asking');
        assert.ok(saving().disabled, 'there is nothing to save, so the saving is not offered');
        assert.deepEqual([...editor.missing], [], 'every phrase the drawer asked for is one the page ships');
        assert.deepEqual(editor.errors, []);
    });

    it('says so when the menu is in no header, rather than listing nothing', async () => {
        await askToPublish(editorData({ headers: [] }));

        assert.ok(within(drawer()).getByText(worded('editor.publish.noHeaders')));
    });

    it('publishes nothing when it is left', async () => {
        const editor = await askToPublish(editorData({ headers: [headerTakeover(1)] }));

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.cancel') }));

        await waitFor(() => assert.ok(screen.queryByRole('dialog') === null, 'the drawer is gone'));
        assert.equal(editor.publishes(), 0);
    });
});

describe('a publish the engine accepts', () => {
    it('is asked for once and says which version is live and when', async () => {
        const editor = await askToPublish(editorData({ headers: [headerTakeover(1)] }));

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));

        assert.equal(editor.publishes(), 1, 'the engine is asked once');
        await editor.answerPublish({ kind: 'published', version: 1004 });
        assert.match(
            screen.getByText(/^editor\.publish\.published/).textContent ?? '',
            /^editor\.publish\.published 1004 \S/,
            'the version that went live, as the number it is rather than as a quantity, and the moment it did'
        );
        assert.deepEqual(editor.errors, []);
    });

    it('says so to an admin whose role may publish the menu but not change it', async () => {
        const editor = await askToPublish(editorData({ may: { change: false, publish: true } }));

        fireEvent.click(within(drawer()).getByRole('button', { name: worded('editor.publish.confirm') }));
        await editor.answerPublish({ kind: 'published', version: 4 });

        assert.match(
            screen.getByText(/^editor\.publish\.published 4 /).textContent ?? '',
            /^editor\.publish\.published 4 \S/,
            'an admin who may publish is told what their publish did, whether or not they may change the menu'
        );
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
    it('is not published: the offer is refused and the screen says there is something unsaved', async () => {
        const editor = drawEditor(editorData({ headers: [headerTakeover(1)] }));
        await editor.read(treeOf(storedTree([titled('a', 'Bags'), titled('b', 'Sale'), titled('c', 'Shoes')])));

        await dragTo('c', 0);

        await waitFor(() => assert.ok(screen.getByText(worded('editor.save.unsaved'))));
        assert.ok(offer().disabled, 'what is published is a stored version, so this one is not offered');
        fireEvent.click(offer());
        assert.ok(screen.queryByRole('dialog') === null, 'and no drawer opens behind the person’s back');
        assert.equal(editor.publishes(), 0);
    });

    it('is saved the moment the person asks, and may then be published', async () => {
        const editor = drawEditor(editorData({ headers: [headerTakeover(1)] }));
        await editor.read(treeOf(storedTree([titled('a', 'Bags'), titled('b', 'Sale'), titled('c', 'Shoes')])));
        await dragTo('c', 0);
        await waitFor(() => assert.ok(screen.getByText(worded('editor.save.unsaved'))));

        fireEvent.click(saving());

        assert.deepEqual(
            editor.saves.map((save) => save.tree.parts.map((part) => part.id)),
            [['c', 'a', 'b']],
            'the saving the editor already does, asked for now rather than after its wait'
        );
        await editor.answerSave({ kind: 'saved', revision: 5 });
        await waitFor(() => assert.ok(screen.queryByText(worded('editor.save.unsaved')) === null));
        fireEvent.click(offer());
        await waitFor(() => assert.ok(drawer(), 'the draft on the screen is now the one the server has'));
    });
});
