/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's header and the row under it, through the real screen: the menu's name with the way back to the list of
 * menus and to its versions, the actions of the version on the screen, the version chosen with what it says about
 * itself, and the one store view the whole screen is looked at in — the preview, the title a person types, the marks
 * of the tree and the pages a preview can open all follow it.
 *
 * What the badge and the line say for each version is `version-bar.test.ts`; here each is shown to reach the screen
 * once. The states around the regions — the menu being read, a save that failed, a save the person asked for — are
 * the screen's too.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { RequestError } from '@hryvinskyi/admin-ui';
import {
    campaignVersion,
    EDITOR_URLS,
    editorData,
    editorWording,
    MENU_ID,
    readOnlyData,
    storedBar,
} from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, editorFacts, type DrawnEditor } from '../../test/editor-harness.tsx';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { AddressAsk, PreviewAddressing } from '../application/view-as.ts';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

const versionChoice = (): HTMLSelectElement =>
    screen.getByRole<HTMLSelectElement>('combobox', { name: worded('editor.version.label') });

const storeViewChoice = (): HTMLSelectElement =>
    screen.getByRole<HTMLSelectElement>('combobox', { name: worded('editor.version.storeView') });

const titleOf = (id: string): HTMLInputElement => {
    const input = document.getElementById(`mega-menu-part-${id}-t`);
    assert.ok(input instanceof HTMLInputElement, `the title of ${id} is drawn`);

    return input;
};

/** Changes the title of the bar's first item, which leaves the screen with a change the server has not got. */
function retitle(title: string): void {
    fireEvent.click(screen.getByRole('treeitem', { name: /Bags/ }));
    fireEvent.input(titleOf('i_bags'), { target: { value: title } });
}

/** Lets the wait of the saving pass, which sends the save. */
const waited = (editor: DrawnEditor): void => editor.time.advance(SAVE_AFTER_MS);

describe('the head of the editor', () => {
    it('is the menu’s name under the way back to the list of menus, beside the way to its versions', async () => {
        const editor = drawEditor(editorData({ menu: { id: MENU_ID, code: 'summer', name: 'Summer menu', storeIds: [1, 2] } }));
        await editor.read(treeOf(storedBar()));

        assert.ok(screen.getByRole('heading', { level: 1, name: 'Summer menu' }));
        assert.equal(
            within(screen.getByRole('banner')).getByRole('link', { name: 'Menus' }).getAttribute('href'),
            'https://admin.test/admin/hryvinskyi_mega_menu/menus/index/',
        );
        assert.equal(screen.getByRole('link', { name: worded('editor.header.versions') }).getAttribute('href'), EDITOR_URLS.versions);
        assert.deepEqual([...editor.missing], [], 'every phrase the island asked for is one the page ships');
    });

    it('leaves the way to the versions to an admin who may only look, who has nothing to save', async () => {
        const editor = drawEditor(readOnlyData());
        await editor.read(treeOf(storedBar()));

        assert.ok(screen.getByRole('link', { name: worded('editor.header.versions') }));
    });

    it('stands over a skeleton of the screen while the menu is read, its choices waiting for it', async () => {
        const editor = drawEditor(editorData());

        const reading = screen.getAllByRole('status', { name: worded('editor.loading') });
        assert.deepEqual(reading.map((one) => one.getAttribute('aria-busy')), ['true', 'true'], 'a card for the menu’s column and one for the preview');
        assert.equal(versionChoice().disabled, true);
        assert.equal(storeViewChoice().disabled, true);
        await editor.read(treeOf(storedBar()));

        assert.deepEqual(screen.queryAllByRole('status', { name: worded('editor.loading') }), []);
        assert.equal(versionChoice().disabled, false);
    });
});

describe('the version on the screen', () => {
    it('says how it stands against what is live, and what is live now', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()), undefined, { changed: 3 });

        assert.ok(screen.getByText('editor.version.badge.changes.other 3 %2 %3'));
        assert.ok(screen.getByText('editor.version.line.live editor.version.regular %1 %2 %3 03 Nov 09:12'));
    });

    for (const [what, holder, place, line] of [
        ['the theme’s own menu', null, 'header', worded('editor.version.line.fresh')],
        ['the menu that holds the header', { id: 9, name: 'Trade menu' }, 'header', 'editor.version.line.freshHeld Trade menu %2 %3'],
        ['nothing in a place of the shop’s own', { id: 9, name: 'Trade menu' }, 'manual', worded('editor.version.line.freshManual')],
    ] as const) {
        it(`names what visitors see until the menu is first published: ${what}`, async () => {
            const { stores } = editorData();
            assert.ok(Array.isArray(stores));
            const editor = drawEditor(editorData({
                live: null, stores: stores.map((store) => ({ ...store, heldBy: holder })),
            }));
            await editor.read(treeOf(storedBar()), undefined, { placement: { place, storeIds: [1] } });

            assert.ok(screen.getByText(line));
        });
    }

    it('counts its changes again once a save has landed, as the server counts them', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()));
        assert.ok(screen.getByText(worded('editor.version.badge.same')));

        retitle('Handbags');
        waited(editor);
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
        await editor.answerCount(1);

        assert.deepEqual(editor.counted, [31]);
        assert.ok(screen.getByText('editor.version.badge.changes.one 1 %2 %3'));
    });

    it('opens a campaign on its first day and explicitly saves its edits without rounding schedule seconds', async () => {
        const writes: unknown[] = [];
        const editor = drawEditor(editorData({ versions: [editorData()['version'], campaignVersion()],
            previews: [{ storeId: 1, address: ENGLISH }] }), {
            campaigns: {
                async saveCampaign(input) {
                    writes.push(input);
                    return { kind: 'saved', version: { ...editorFacts(editorData({ version: campaignVersion() })).version, revision: 10 } };
                },
                async scheduleCampaign() { throw new Error('Dates must not be reset by saving'); },
            },
            addressing: { async addressOf() { return ENGLISH; } },
        });
        await editor.read(treeOf(storedBar()));
        assert.deepEqual([...versionChoice().options].map((option) => option.textContent), [
            worded('editor.version.draft'),
            'editor.version.campaignFrom Black Friday Fri 27 Nov %3',
            worded('editor.campaign.new'),
        ]);

        fireEvent.change(versionChoice(), { target: { value: '40' } });
        await editor.read(treeOf(storedBar()), 9, { changed: 2, baseKey: 'campaign-ground' });

        assert.deepEqual(editor.readVersions, [31, 40]);
        assert.ok(screen.getByText('editor.version.badge.scheduled 27 Nov 30 Nov %3'));
        assert.equal(screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.save.campaign') }).disabled, true);
        assert.equal(screen.getByRole<HTMLButtonElement>('button', { name: worded('editor.publish.schedule') }).disabled, false);
        assert.ok(screen.getByRole('button', { name: worded('editor.add.open') }));
        assert.ok(screen.getByDisplayValue('2026-11-27'));
        retitle('Handbags');
        editor.time.advance(SAVE_AFTER_MS * 3);
        assert.equal(writes.length, 0);
        const leaving = new Event('beforeunload', { cancelable: true });
        window.dispatchEvent(leaving);
        assert.ok(leaving.defaultPrevented);
        fireEvent.click(screen.getByRole('button', { name: worded('editor.save.campaign') }));
        await waitFor(() => assert.equal(writes.length, 1));
        assert.partialDeepStrictEqual(writes[0], {
            version: 40, revision: 9, name: 'Black Friday', baseKey: 'campaign-ground', preserveSchedule: true,
        });
        assert.doesNotMatch(JSON.stringify(writes[0]), /"(startsAt|endsAt)":/);
        assert.match(JSON.stringify(writes[0]), /Handbags/);
        assert.deepEqual(editor.saves, [], 'no change of it reaches the draft’s saving');
    });

    it('flushes the dirty draft before reading the chosen campaign', async () => {
        const editor = drawEditor(editorData({ versions: [editorData()['version'], campaignVersion()] }));
        await editor.read(treeOf(storedBar()));

        retitle('Handbags');

        fireEvent.change(versionChoice(), { target: { value: '40' } });
        assert.equal(editor.saves.length, 1);
        assert.deepEqual(editor.readVersions, [31]);
        assert.equal(versionChoice().disabled, true);
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
        await waitFor(() => assert.deepEqual(editor.readVersions, [31, 40]));
    });
});

describe('the store view the screen is looked at in', () => {
    it('is the one the preview is drawn for, the one a title is typed for and the one the tree names parts in', async () => {
        const editor = drawEditor(editorData({ previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: GERMAN }] }));
        await editor.read(treeOf(storedBar()));
        assert.deepEqual([...storeViewChoice().options].map((option) => option.textContent), ['English', 'Deutsch']);

        fireEvent.change(storeViewChoice(), { target: { value: '2' } });
        retitle('Taschen');
        waited(editor);

        assert.equal(editor.container.querySelector('iframe')?.getAttribute('src'), GERMAN);
        assert.equal(titleOf('i_bags').placeholder, 'Bags', 'the title every store view falls back to shows through');
        assert.deepEqual(editor.saves.at(-1)?.tree.parts[0]?.values['t'], { '*': 'Bags', de: 'Taschen' });
        fireEvent.click(screen.getByRole('button', { name: worded('editor.tabs.backToItems') }));
        assert.ok(screen.getByRole('treeitem', { name: /Taschen/ }), 'the tree names the part as the store view does');
        assert.equal(screen.queryByRole('combobox', { name: worded('editor.form.titles.storeView') }), null, 'the form chooses no store view of its own');
    });

    it('marks a part that has no title of its own there, as the store view and the default one are named', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()));
        const mark = 'editor.tree.untranslated Deutsch English %3';
        assert.equal(screen.queryByLabelText(mark), null, 'nothing is untranslated in the default store view');

        fireEvent.change(storeViewChoice(), { target: { value: '2' } });

        const row = screen.getByRole('treeitem', { name: /Sale/ });
        assert.ok(within(row).getByLabelText(mark));
    });

    it('is the one whose pages a preview can open', async () => {
        const addressing: PreviewAddressing = {
            addressOf: (ask: AddressAsk): Promise<string | null> => Promise.resolve(`https://shop.test/visit/${String(ask.storeId)}`),
        };
        const about = { value: 'cms:about-us', label: 'CMS page: Über uns', visit: { pageType: 'cms', categoryId: null, cmsPage: 'about-us' } };
        const home = { value: 'home', label: 'Home page', visit: { pageType: 'home', categoryId: null, cmsPage: null } };
        const editor = drawEditor(
            editorData({
                previews: [{ storeId: 1, address: ENGLISH }, { storeId: 2, address: GERMAN }],
                pages: [{ storeId: 1, pages: [home] }, { storeId: 2, pages: [home, about] }],
            }),
            { addressing },
        );
        await editor.read(treeOf(storedBar()));
        const pages = (): readonly (string | null)[] =>
            [...screen.getByRole<HTMLSelectElement>('combobox', { name: worded('editor.viewAs.page') }).options].map((option) => option.textContent);
        assert.deepEqual(pages(), ['Home page']);

        fireEvent.change(storeViewChoice(), { target: { value: '2' } });

        await waitFor(() => assert.deepEqual(pages(), ['Home page', 'CMS page: Über uns']));
    });
});

describe('what the screen says of the saving', () => {
    it('offers to try a save that failed again, which sends it again', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()));
        retitle('Handbags');
        waited(editor);

        await editor.failSave(new RequestError('network'));
        assert.ok(screen.getByText(worded('editor.save.failed')));
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

        assert.equal(editor.saves.length, 2);
    });

    it('says the draft is saved after the person saved it, and nothing after a save the screen sent by itself', async () => {
        const editor = drawEditor(editorData());
        await editor.read(treeOf(storedBar()));

        retitle('Handbags');
        waited(editor);
        await editor.answerSave({ kind: 'saved', revision: 5, headers: [] });
        assert.equal(screen.queryByText(worded('editor.save.saved')), null);

        fireEvent.input(titleOf('i_bags'), { target: { value: 'Big bags' } });
        fireEvent.click(screen.getByRole('button', { name: worded('editor.save.draft') }));
        await editor.answerSave({ kind: 'saved', revision: 6, headers: [] });
        assert.ok(screen.getByText(worded('editor.save.saved')));
    });
});
