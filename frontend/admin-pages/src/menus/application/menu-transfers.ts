/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Moving menus between shops from the Menus page: a file chosen in the drawer "Import a menu" is read and sent as text
 * for what it holds, then imported with the person's choices; a menu, or every menu, is exported and its file saved.
 * Each ends in an event the page's reducer applies.
 *
 * - A file larger than the page's limit is refused before it is read; nothing is sent.
 * - Reading a file goes through one latest request: choosing another file, or closing the drawer, drops the answer
 *   for the one before.
 * - The import goes through the page's one write gate, so a second press while it is on its way sends nothing, and
 *   nothing is repeated on its own. It sends every link this shop does not have with its choice, the untouched ones
 *   the way the server suggested. Its answer puts the server's fresh menus in the list, closes the drawer if it is still
 *   open, and says what arrived. A refusal or a failure keeps the drawer, the file and the choices, and says why; with
 *   the drawer closed meanwhile, it is told above the list.
 * - An export goes through a gate of its own: a second press while one downloads saves nothing twice.
 */
import { settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import { canRun, sentChoices, stepImport } from '../domain/menu-import.ts';
import type { MenuRow } from '../domain/model.ts';
import { importedResult, type ActionResult } from '../domain/row-actions.ts';
import { importDrawerOf, type MenusScreen, type ScreenEvent } from './menus-screen.ts';
import type { ChosenFile, Downloads, ExportedFile, MenuExports, MenusPageClient } from './ports.ts';
import type { WriteGate } from './write-gate.ts';

export interface TransferDeps {
    readonly client: MenusPageClient;
    /** The page's one write gate. */
    readonly gate: WriteGate;
    /** Reading a file for what it holds: only the newest counts. */
    readonly previews: LatestRequest;
    /** Downloading an export: one at a time. */
    readonly files: WriteGate;
    readonly exports: MenuExports;
    readonly downloads: Downloads;
    dispatch(event: ScreenEvent): void;
    /** The page as it stands now. */
    current(): MenusScreen;
}

/** A refusal the page has no sentence of its own for: shown as a request the server rejected, for that reason. */
const rejected = (refusal: string): RequestFailure => ({ kind: 'rejected', reason: refusal });

/** Reads the chosen file and asks the server what it holds; refuses it first when it is larger than the limit. */
export async function chooseImportFile(deps: TransferDeps, chosen: ChosenFile): Promise<void> {
    const screen = deps.current();
    const drawer = importDrawerOf(screen);
    if (drawer === null || screen.page.status !== 'ready') {
        return;
    }
    const { serial } = drawer;
    const file = { name: chosen.name, size: chosen.size };
    const limit = screen.page.data.importLimit;
    deps.dispatch({ type: 'importChosen', serial, file, limit });
    if (stepImport(drawer.state, { type: 'chosen', file, limit }).step !== 'reading') {
        return;
    }
    const outcome = await deps.previews.run(async (signal) => {
        const text = await chosen.text();
        return { text, answer: await deps.client.previewImport(text, signal) };
    });
    settle(outcome, {
        done: ({ text, answer }) => deps.dispatch(answer.kind === 'previewed'
            ? { type: 'importPreviewed', serial, preview: answer.preview, text }
            : { type: 'importRefused', serial, refusal: answer.refusal }),
        failed: (failure) => deps.dispatch({ type: 'importFailed', serial, failure }),
    });
}

/** Imports the file read in the drawer, with the choices made. */
export async function runImport(deps: TransferDeps): Promise<void> {
    const screen = deps.current();
    const drawer = importDrawerOf(screen);
    if (drawer === null || screen.sending || !canRun(drawer.state)) {
        return;
    }
    const { serial, text } = drawer;
    const choices = sentChoices(drawer.state);
    const running = deps.gate.run((signal) => deps.client.importMenus(text, choices, signal));
    if (running === null) {
        return;
    }
    deps.dispatch({ type: 'importStarted', serial });
    settle(await running, {
        done: (answer) => deps.dispatch(answer.kind === 'refused'
            ? { type: 'importFailed', serial, failure: rejected(answer.refusal) }
            : { type: 'imported', serial, data: answer.data, result: importedResult(answer.menus, answer.links) }),
        failed: (failure) => deps.dispatch({ type: 'importFailed', serial, failure }),
    });
}

/** Downloads an export, saves its file and says what was exported as what. */
async function exported(
    deps: TransferDeps,
    work: (signal: AbortSignal) => Promise<ExportedFile>,
    result: (file: ExportedFile) => ActionResult,
): Promise<void> {
    const running = deps.files.run(work);
    if (running === null) {
        return;
    }
    settle(await running, {
        done: (file) => {
            deps.downloads.save(file.fileName, file.text);
            deps.dispatch({ type: 'told', result: result(file) });
        },
        failed: (failure) => deps.dispatch({ type: 'rowFailed', failure }),
    });
}

/** Exports one menu with its versions. */
export const exportMenu = (deps: TransferDeps, row: MenuRow): Promise<void> => exported(
    deps,
    (signal) => deps.exports.one(row.id, signal),
    (file) => ({ code: 'exported', name: row.name, file: file.fileName }),
);

/** Exports every menu in one file. */
export const exportEveryMenu = (deps: TransferDeps): Promise<void> => exported(
    deps,
    (signal) => deps.exports.all(signal),
    (file) => ({ code: 'exportedAll', count: file.count, file: file.fileName }),
);
