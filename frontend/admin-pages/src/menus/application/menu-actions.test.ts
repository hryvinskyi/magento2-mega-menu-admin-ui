/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The actions on the Menus page, through the page's own client over a JSON client the test answers in the server's
 * shape: creating a menu from the drawer, renaming, duplicating and deleting one from its row. What the server refuses
 * becomes the form's fault when the page knows the refusal, and the page's error strip otherwise; after an action the
 * list is the server's fresh one, and the page says what happened.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { RequestError } from '@hryvinskyi/admin-ui';
import { pageMenusClient } from '../adapters/menus-client.ts';
import {
    answered,
    mainMenu,
    menuRow,
    menusData,
    menusUrl,
    refusal,
    spareMenu,
    URLS,
    withMenu,
} from '../../test/menus-fixtures.ts';
import { scriptedClient, type ScriptedClient } from '../../test/scripted-client.ts';
import type { MenuRow } from '../domain/model.ts';
import type { NewMenuForm } from '../domain/new-menu.ts';
import { askAgain, deleteMenu, duplicateMenu, saveRename, submitNewMenu, type MenuActionDeps } from './menu-actions.ts';
import { createDrawerOf, drawerFaults, openScreen, reduceScreen, type CreateDrawer, type MenusScreen, type ScreenEvent } from './menus-screen.ts';
import { createWriteGate } from './write-gate.ts';

interface Desk {
    readonly script: ScriptedClient;
    readonly deps: MenuActionDeps;
    readonly opened: string[];
    screen(): MenusScreen;
    dispatch(event: ScreenEvent): void;
}

/** The page opened on its printed data, its actions wired to a client the test answers. */
function desk(data: Record<string, unknown> = menusData()): Desk {
    const script = scriptedClient();
    const client = pageMenusClient(script.client, menusUrl, data);
    let screen = openScreen(client, () => undefined);
    const opened: string[] = [];
    const dispatch = (event: ScreenEvent): void => {
        screen = reduceScreen(screen, event);
    };
    const deps: MenuActionDeps = {
        client,
        gate: createWriteGate(() => undefined),
        dispatch,
        current: () => screen,
        open: (address) => void opened.push(address),
    };
    return { script, deps, opened, screen: () => screen, dispatch };
}

const menusOf = (screen: MenusScreen): readonly MenuRow[] => (screen.page.status === 'ready' ? screen.page.data.menus : []);
const namesOf = (screen: MenusScreen): readonly string[] => menusOf(screen).map((menu) => menu.name);
const rowNamed = (screen: MenusScreen, name: string): MenuRow => {
    const row = menusOf(screen).find((menu) => menu.name === name);
    assert.ok(row !== undefined, `a row named ${name}`);
    return row;
};

/** Opens the drawer and fills it in: a header menu for Polski, from the catalogue. */
function filledIn(page: Desk, fields: Partial<NewMenuForm> = {}): void {
    page.dispatch({ type: 'drawerOpened', name: 'New menu' });
    const drawer = createDrawerOf(page.screen());
    assert.ok(drawer !== null);
    page.dispatch({ type: 'formChanged', form: { ...drawer.form, name: 'Winter sale', stores: [3], ...fields } });
}

/** Lets the answer the test gave reach the page. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const winterSale = (): Record<string, unknown> => menuRow({ id: 7, name: 'Winter sale', code: 'winter-sale' });

describe('creating a menu', () => {
    it('sends nothing while the form has a fault, and shows the store views\' fault once a submit was tried', async () => {
        const page = desk();
        filledIn(page, { name: '', stores: [] });
        const drawer = (): CreateDrawer => {
            const open = createDrawerOf(page.screen());
            assert.ok(open !== null);
            return open;
        };
        assert.deepEqual(drawerFaults(drawer(), menusOf(page.screen())), { name: { code: 'nameMissing' }, stores: null });

        await submitNewMenu(page.deps);

        assert.deepEqual(page.script.requests, []);
        assert.deepEqual(drawerFaults(drawer(), menusOf(page.screen())), {
            name: { code: 'nameMissing' },
            stores: { code: 'noStoreView' },
        });
    });

    it('sends the form to the create address, puts the server\'s fresh list on the page and says the menu was created', async () => {
        const page = desk();
        filledIn(page);

        const submitting = submitNewMenu(page.deps);
        assert.equal(page.screen().sending, true);
        page.script.answer(answered(withMenu(menusData(), winterSale()), { id: 7 }));
        await submitting;

        assert.deepEqual(page.script.requests.map(({ method, url, body }) => ({ method, url, body })), [{
            method: 'post',
            url: URLS.create,
            body: { name: 'Winter sale', place: 'header', stores: [3], seed: 'catalogue', copyOf: null },
        }]);
        assert.deepEqual(namesOf(page.screen()), ['Footer links', 'Main menu', 'Spare menu', 'Winter menu', 'Winter sale']);
        assert.equal(page.screen().drawer, null);
        assert.equal(page.screen().sending, false);
        assert.deepEqual(page.screen().message, { tone: 'done', result: { code: 'created', name: 'Winter sale' } });
        assert.deepEqual(page.opened, [], 'there is no editor to open');
    });

    it('opens the new menu in the editor once the page has an editor', async () => {
        const editor = 'https://admin.test/admin/hryvinskyi_mega_menu/editor/index/key/e1/';
        const page = desk(menusData({ editor }));
        filledIn(page);

        const submitting = submitNewMenu(page.deps);
        page.script.answer(answered(withMenu(menusData({ editor }), winterSale()), { id: 7 }));
        await submitting;

        assert.deepEqual(page.opened, [`${editor}?id=7`]);
    });

    it('sends one request when the form is submitted twice while the first is on its way', async () => {
        const page = desk();
        filledIn(page);

        const first = submitNewMenu(page.deps);
        const second = submitNewMenu(page.deps);
        page.script.answer(answered(withMenu(menusData(), winterSale()), { id: 7 }));
        await Promise.all([first, second]);

        assert.equal(page.script.requests.length, 1);
    });

    it('says what was created above the list when the answer arrives after the drawer was closed, and opens no editor', async () => {
        const editor = 'https://admin.test/admin/hryvinskyi_mega_menu/editor/index/key/e1/';
        const page = desk(menusData({ editor }));
        filledIn(page);

        const submitting = submitNewMenu(page.deps);
        page.dispatch({ type: 'drawerClosed' });
        page.script.answer(answered(withMenu(menusData({ editor }), winterSale()), { id: 7 }));
        await submitting;

        assert.equal(namesOf(page.screen()).length, 5);
        assert.equal(page.screen().drawer, null);
        assert.deepEqual(page.screen().message, { tone: 'done', result: { code: 'created', name: 'Winter sale' } });
        assert.deepEqual(page.opened, []);
    });

    const late: readonly (readonly [string, (script: ScriptedClient) => void, { kind: string; reason: string | null }])[] = [
        ['a name the server refused', (script) => script.answer(refusal('identifier_taken', 'winter-sale')), { kind: 'rejected', reason: 'identifier_taken' }],
        ['a network failure', (script) => script.refuse(new RequestError('network')), { kind: 'network', reason: null }],
    ];
    for (const [what, fail, failure] of late) {
        it(`tells ${what} above the list when the drawer was closed meanwhile`, async () => {
            const page = desk();
            filledIn(page);

            const submitting = submitNewMenu(page.deps);
            page.dispatch({ type: 'drawerClosed' });
            fail(page.script);
            await submitting;

            assert.deepEqual(page.screen().message, { tone: 'failed', failure });
            assert.equal(page.screen().sending, false);
        });
    }

    it('leaves a drawer opened meanwhile alone when the answer for the one before arrives', async () => {
        const page = desk();
        filledIn(page);
        const submitting = submitNewMenu(page.deps);
        page.dispatch({ type: 'drawerClosed' });
        page.dispatch({ type: 'importOpened' });

        page.script.refuse(new RequestError('network'));
        await submitting;

        const drawer = page.screen().drawer;
        assert.deepEqual([drawer?.kind, drawer?.failure], ['import', null]);
        assert.equal(page.screen().message?.tone, 'failed');
    });

    const refusals: readonly (readonly [string, Record<string, unknown>, ReturnType<typeof drawerFaults>])[] = [
        ['a taken identifier is the name\'s fault, naming the identifier', refusal('identifier_taken', 'winter-sale'), {
            name: { code: 'identifierTaken', identifier: 'winter-sale' },
            stores: null,
        }],
        ['a missing name is the name\'s fault', refusal('name_missing'), { name: { code: 'nameMissing' }, stores: null }],
        ['a name too long is the name\'s fault', refusal('name_too_long'), { name: { code: 'nameTooLong' }, stores: null }],
        ['no store view is the store views\' fault', refusal('no_store_view'), { name: null, stores: { code: 'noStoreView' } }],
    ];
    for (const [rule, answer, faults] of refusals) {
        it(`shows what the server refused in the form: ${rule}`, async () => {
            const page = desk();
            filledIn(page);

            const submitting = submitNewMenu(page.deps);
            page.script.answer(answer);
            await submitting;

            const drawer = createDrawerOf(page.screen());
            assert.ok(drawer !== null, 'the drawer stays open');
            assert.deepEqual(drawerFaults(drawer, menusOf(page.screen())), faults);
            assert.equal(page.screen().message, null);
            assert.equal(page.screen().sending, false);
        });
    }

    const failures: readonly (readonly [string, (script: ScriptedClient) => void, { kind: string; reason: string | null }])[] = [
        ['a refusal the page does not know', (script) => script.answer(refusal('unknown_seed')), { kind: 'rejected', reason: 'unknown_seed' }],
        ['a network failure', (script) => script.refuse(new RequestError('network')), { kind: 'network', reason: null }],
    ];
    for (const [what, fail, failure] of failures) {
        it(`shows ${what} in the drawer and keeps the form as it was filled in`, async () => {
            const page = desk();
            filledIn(page);
            const before = createDrawerOf(page.screen())?.form;

            const submitting = submitNewMenu(page.deps);
            fail(page.script);
            await submitting;

            assert.deepEqual(createDrawerOf(page.screen())?.failure, failure);
            assert.equal(page.screen().message, null, 'nothing is said behind the drawer');
            assert.deepEqual(createDrawerOf(page.screen())?.form, before);
            assert.equal(page.screen().sending, false);
        });
    }
});

describe('renaming a menu', () => {
    it('sends nothing for the name the menu has, and closes the rename', async () => {
        const page = desk();
        page.dispatch({ type: 'renameOpened', id: 1 });
        page.dispatch({ type: 'renameTyped', name: ' Main menu ' });

        await saveRename(page.deps);

        assert.deepEqual(page.script.requests, []);
        assert.equal(page.screen().row, null);
    });

    it('sends the new name, and says the identifier stays as it is', async () => {
        const page = desk();
        page.dispatch({ type: 'renameOpened', id: 1 });
        page.dispatch({ type: 'renameTyped', name: 'Top menu' });

        const renaming = saveRename(page.deps);
        page.script.answer(answered(menusData({ menus: [{ ...mainMenu(), name: 'Top menu' }] })));
        await renaming;

        assert.deepEqual(page.script.requests.map(({ url, body }) => ({ url, body })), [{ url: URLS.rename, body: { id: 1, name: 'Top menu' } }]);
        assert.deepEqual(namesOf(page.screen()), ['Top menu']);
        assert.equal(page.screen().row, null);
        assert.deepEqual(page.screen().message, { tone: 'done', result: { code: 'renamed', name: 'Top menu', identifier: 'main-menu' } });
    });

    it('shows a name the server refused under the name, and stays open', async () => {
        const page = desk();
        page.dispatch({ type: 'renameOpened', id: 1 });
        page.dispatch({ type: 'renameTyped', name: 'Top menu' });

        const renaming = saveRename(page.deps);
        page.script.answer(refusal('name_too_long'));
        await renaming;

        assert.deepEqual(page.screen().row, { id: 1, mode: 'renaming', name: 'Top menu', fault: { code: 'nameTooLong' } });
    });
});

describe('duplicating a menu', () => {
    it('sends the menu, puts the copy in the list and says what was copied', async () => {
        const page = desk();
        const main = rowNamed(page.screen(), 'Main menu');

        const copying = duplicateMenu(page.deps, main);
        page.script.answer(answered(withMenu(menusData(), menuRow({ id: 8, name: 'Main menu (copy)', code: 'main-menu-copy' })), { id: 8 }));
        await copying;

        assert.deepEqual(page.script.requests.map(({ url, body }) => ({ url, body })), [{ url: URLS.duplicate, body: { id: 1 } }]);
        assert.ok(namesOf(page.screen()).includes('Main menu (copy)'));
        assert.deepEqual(page.screen().message, { tone: 'done', result: { code: 'copied', name: 'Main menu' } });
    });
});

describe('asking AI Models again for a draft that failed', () => {
    const suggestions = 'https://admin.test/admin/hryvinskyi_mega_menu/suggestions/index/key/s1/';
    const failed = (): Record<string, unknown> => menusData({ ai: true, suggestions, menus: [{ ...spareMenu(), proposal: 'failed' }] });

    it('asks for the saved menu only, puts its new state in the list and says it is being drafted', async () => {
        const page = desk(failed());

        const asking = askAgain(page.deps, rowNamed(page.screen(), 'Spare menu'));
        page.script.answer(answered(menusData({ ai: true, suggestions, menus: [{ ...spareMenu(), proposal: 'asked' }] }), { id: 4, queued: true }));
        await asking;

        assert.deepEqual(page.script.requests.map(({ url, body }) => ({ url, body })), [{ url: URLS.create, body: { retryId: 4 } }]);
        assert.equal(rowNamed(page.screen(), 'Spare menu').proposal, 'asked');
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'queued', name: 'Spare menu', review: `${suggestions}?menu=4` },
        });
    });

    it('says it could not be asked for when the server saved no request', async () => {
        const page = desk(failed());

        const asking = askAgain(page.deps, rowNamed(page.screen(), 'Spare menu'));
        page.script.answer(answered(failed(), { id: 4, queued: false }));
        await asking;

        assert.equal(page.screen().message?.tone, 'failed');
        assert.equal(rowNamed(page.screen(), 'Spare menu').proposal, 'failed');
        assert.equal(page.screen().sending, false);
    });
});

describe('deleting a menu', () => {
    it('sends the menu, takes it out of the list and names the store views that went back to the theme\'s menu', async () => {
        const page = desk();
        const main = rowNamed(page.screen(), 'Main menu');
        page.dispatch({ type: 'confirmOpened', id: 1 });

        const deleting = deleteMenu(page.deps, main);
        page.script.answer(answered(menusData({ menus: [spareMenu()] }), { stores: ['English', 'Deutsch'] }));
        await deleting;

        assert.deepEqual(page.script.requests.map(({ url, body }) => ({ url, body })), [{ url: URLS.delete, body: { id: 1 } }]);
        assert.deepEqual(namesOf(page.screen()), ['Spare menu']);
        assert.equal(page.screen().row, null);
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'deletedFrom', name: 'Main menu', stores: ['English', 'Deutsch'] },
        });
    });

    it('shows a failure on the page\'s error strip and keeps the question open', async () => {
        const page = desk();
        const main = rowNamed(page.screen(), 'Main menu');
        page.dispatch({ type: 'confirmOpened', id: 1 });

        const deleting = deleteMenu(page.deps, main);
        await settled();
        page.script.refuse(new RequestError('server'));
        await deleting;

        assert.deepEqual(page.screen().message, { tone: 'failed', failure: { kind: 'server', reason: null } });
        assert.deepEqual(page.screen().row, { id: 1, mode: 'confirming' });
        assert.equal(namesOf(page.screen()).length, 4);
    });
});
