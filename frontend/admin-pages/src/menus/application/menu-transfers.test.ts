/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Moving menus between shops from the Menus page, through the page's own client over a JSON client the test answers
 * in the server's shape: a chosen file is read and sent as text for what it holds, then imported with the person's
 * choices; a menu, or every menu, is exported to a file the browser saves. Reading a file and saving one are the
 * page's ports, replaced here.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLatestRequest, RequestError } from '@hryvinskyi/admin-ui';
import { pageMenusClient } from '../adapters/menus-client.ts';
import {
    EXPORT_TEXT,
    IMPORT_LIMIT,
    importedAnswer,
    importedMenu,
    menusData,
    menusUrl,
    notExport,
    previewAnswer,
    URLS,
    withMenu,
} from '../../test/menus-fixtures.ts';
import { scriptedClient, type ScriptedClient } from '../../test/scripted-client.ts';
import type { MenuRow } from '../domain/model.ts';
import type { ImportState } from '../domain/menu-import.ts';
import { exportEveryMenu, exportMenu, chooseImportFile, runImport, type TransferDeps } from './menu-transfers.ts';
import { importDrawerOf, openScreen, reduceScreen, type MenusScreen, type ScreenEvent } from './menus-screen.ts';
import type { ChosenFile, ExportedFile } from './ports.ts';
import { createWriteGate } from './write-gate.ts';

interface Desk {
    readonly script: ScriptedClient;
    readonly deps: TransferDeps;
    /** The files saved, each as its name and its text. */
    readonly saved: (readonly [string, string])[];
    /** The exports asked for: a menu's id, or every menu. */
    readonly exported: (number | 'all')[];
    screen(): MenusScreen;
    dispatch(event: ScreenEvent): void;
}

const ONE_FILE: ExportedFile = { fileName: 'main-menu-shop-test.json', text: EXPORT_TEXT, count: 1 };
const ALL_FILE: ExportedFile = { fileName: 'mega-menu-shop-test.json', text: EXPORT_TEXT, count: 4 };

/** The page opened on its printed data, its transfers wired to a client the test answers. */
function desk(): Desk {
    const script = scriptedClient();
    const client = pageMenusClient(script.client, menusUrl, menusData());
    let screen = openScreen(client, () => undefined);
    const saved: (readonly [string, string])[] = [];
    const exported: (number | 'all')[] = [];
    const dispatch = (event: ScreenEvent): void => {
        screen = reduceScreen(screen, event);
    };
    const deps: TransferDeps = {
        client,
        gate: createWriteGate(() => undefined),
        previews: createLatestRequest(() => undefined),
        files: createWriteGate(() => undefined),
        exports: {
            one: async (id) => {
                exported.push(id);
                return ONE_FILE;
            },
            all: async () => {
                exported.push('all');
                return ALL_FILE;
            },
        },
        downloads: { save: (fileName, text) => void saved.push([fileName, text]) },
        dispatch,
        current: () => screen,
    };
    return { script, deps, saved, exported, screen: () => screen, dispatch };
}

/** A file the person chose, whose text the browser reads as given. */
const chosenFile = (text: string, size = 38_000, name = 'main-menu-staging.json'): ChosenFile =>
    ({ name, size, text: async () => text });

/** Lets what the test did reach the page. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const importState = (page: Desk): ImportState => {
    const drawer = importDrawerOf(page.screen());
    assert.ok(drawer !== null, 'the drawer "Import a menu" is open');
    return drawer.state;
};

const rowsOf = (screen: MenusScreen): readonly MenuRow[] => (screen.page.status === 'ready' ? screen.page.data.menus : []);
const namesOf = (screen: MenusScreen): readonly string[] => rowsOf(screen).map((menu) => menu.name);

/** Opens the drawer, chooses the export file and lets the server say what it holds. */
async function previewed(page: Desk): Promise<void> {
    page.dispatch({ type: 'importOpened' });
    const choosing = chooseImportFile(page.deps, chosenFile(EXPORT_TEXT));
    await settled();
    page.script.answer(previewAnswer());
    await choosing;
}

describe('choosing a file to import', () => {
    it('reads the file and sends its text for what it holds, and the drawer shows what the server read', async () => {
        const page = desk();

        await previewed(page);

        assert.deepEqual(page.script.requests.map(({ method, url, body }) => ({ method, url, body })), [
            { method: 'post', url: URLS.importPreview, body: { file: EXPORT_TEXT } },
        ]);
        const state = importState(page);
        assert.equal(state.step, 'previewed');
        assert.ok(state.step === 'previewed');
        assert.deepEqual(
            [state.file.name, state.preview.menus.map((menu) => menu.name), state.preview.missing.map((link) => link.key)],
            ['main-menu-staging.json', ['Main menu'], ['cat:outlet', 'cms:lookbook-ss27']],
        );
    });

    it('sends nothing for a file larger than the page\'s limit, and says it is too large', async () => {
        const page = desk();
        page.dispatch({ type: 'importOpened' });

        await chooseImportFile(page.deps, chosenFile(EXPORT_TEXT, IMPORT_LIMIT + 1));

        assert.deepEqual(page.script.requests, []);
        assert.deepEqual(importState(page), {
            step: 'refused',
            file: { name: 'main-menu-staging.json', size: IMPORT_LIMIT + 1 },
            refusal: { code: 'tooLarge', limit: IMPORT_LIMIT },
        });
    });

    it('says a file is not a menu export with the member it starts with, as the server read it', async () => {
        const page = desk();
        page.dispatch({ type: 'importOpened' });

        const choosing = chooseImportFile(page.deps, chosenFile('{"navigation":{}}', 12_000, 'navigation-export.json'));
        await settled();
        page.script.answer(notExport('navigation'));
        await choosing;

        assert.deepEqual(importState(page), {
            step: 'refused',
            file: { name: 'navigation-export.json', size: 12_000 },
            refusal: { code: 'notExport', firstMember: 'navigation' },
        });
    });

    it('shows the file chosen last when another is chosen before the first one\'s answer arrived', async () => {
        const page = desk();
        page.dispatch({ type: 'importOpened' });

        const first = chooseImportFile(page.deps, chosenFile('{"navigation":{}}', 12_000, 'navigation-export.json'));
        await settled();
        const second = chooseImportFile(page.deps, chosenFile(EXPORT_TEXT));
        await settled();
        page.script.answer(notExport('navigation'));
        page.script.answer(previewAnswer());
        await Promise.all([first, second]);

        const state = importState(page);
        assert.deepEqual([state.step, state.step === 'previewed' ? state.file.name : ''], ['previewed', 'main-menu-staging.json']);
    });
});

describe('running the import', () => {
    it('sends the choice made, and the server\'s own for a link never touched; the list holds the new menu and the page says what arrived', async () => {
        const page = desk();
        await previewed(page);
        page.dispatch({ type: 'importPicked', key: 'cat:outlet', choice: 'keepAddress' });

        const running = runImport(page.deps);
        assert.equal(page.screen().sending, true);
        page.script.answer(importedAnswer(withMenu(menusData(), importedMenu())));
        await running;

        assert.deepEqual(page.script.requests.slice(1).map(({ method, url, body }) => ({ method, url, body })), [{
            method: 'post',
            url: URLS.importCommit,
            body: { file: EXPORT_TEXT, choices: { 'cat:outlet': 'keep_address', 'cms:lookbook-ss27': 'keep_address' } },
        }]);
        assert.equal(page.screen().drawer, null);
        assert.ok(namesOf(page.screen()).includes('Main menu (imported)'));
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'imported', name: 'Main menu (imported)', versions: 3, links: 40 },
        });
    });

    it('keeps the drawer open with the choices made when the import fails, and says why', async () => {
        const page = desk();
        await previewed(page);
        page.dispatch({ type: 'importPicked', key: 'cat:outlet', choice: 'keepAddress' });

        const running = runImport(page.deps);
        page.script.refuse(new RequestError('network'));
        await running;

        const state = importState(page);
        assert.equal(state.step, 'failed');
        assert.equal(state.step === 'failed' ? state.choices['cat:outlet'] : null, 'keepAddress');
        assert.deepEqual(importDrawerOf(page.screen())?.failure, { kind: 'network', reason: null });
        assert.equal(page.screen().message, null, 'nothing is said behind the drawer');
        assert.equal(page.screen().sending, false);
    });

    it('sends one import when it is run twice while the first is on its way', async () => {
        const page = desk();
        await previewed(page);

        const first = runImport(page.deps);
        const second = runImport(page.deps);
        page.script.answer(importedAnswer(withMenu(menusData(), importedMenu())));
        await Promise.all([first, second]);

        assert.equal(page.script.requests.filter((request) => request.url === URLS.importCommit).length, 1);
    });

    it('says what arrived above the list when the answer comes after the drawer was closed', async () => {
        const page = desk();
        await previewed(page);

        const running = runImport(page.deps);
        page.dispatch({ type: 'drawerClosed' });
        page.script.answer(importedAnswer(withMenu(menusData(), importedMenu())));
        await running;

        assert.ok(namesOf(page.screen()).includes('Main menu (imported)'));
        assert.equal(page.screen().drawer, null);
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'imported', name: 'Main menu (imported)', versions: 3, links: 40 },
        });
    });

    it('says above the list that it failed when the drawer was closed meanwhile', async () => {
        const page = desk();
        await previewed(page);

        const running = runImport(page.deps);
        page.dispatch({ type: 'drawerClosed' });
        page.script.refuse(new RequestError('network'));
        await running;

        assert.deepEqual(page.screen().message, { tone: 'failed', failure: { kind: 'network', reason: null } });
        assert.equal(page.screen().sending, false);
    });
});

describe('exporting', () => {
    it('that ends while a drawer is open is told above the list and leaves the drawer as it is', async () => {
        const page = desk();
        page.dispatch({ type: 'importOpened' });

        await exportEveryMenu(page.deps);

        assert.equal(importDrawerOf(page.screen())?.failure, null);
        assert.equal(page.screen().message?.tone, 'done');
    });

    it('saves a menu\'s file under the name the server gave it, and says what was exported as what', async () => {
        const page = desk();
        const mainRow = rowsOf(page.screen()).find((menu) => menu.name === 'Main menu');
        assert.ok(mainRow !== undefined);

        await exportMenu(page.deps, mainRow);

        assert.deepEqual([page.exported, page.saved], [[1], [['main-menu-shop-test.json', EXPORT_TEXT]]]);
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'exported', name: 'Main menu', file: 'main-menu-shop-test.json' },
        });
    });

    it('saves every menu in one file and says how many it holds', async () => {
        const page = desk();

        await exportEveryMenu(page.deps);

        assert.deepEqual([page.exported, page.saved], [['all'], [['mega-menu-shop-test.json', EXPORT_TEXT]]]);
        assert.deepEqual(page.screen().message, {
            tone: 'done',
            result: { code: 'exportedAll', count: 4, file: 'mega-menu-shop-test.json' },
        });
    });
});
