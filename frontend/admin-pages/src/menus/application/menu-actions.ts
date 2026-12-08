/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The actions on a menu: create one from the drawer, rename, duplicate or delete one from its row. Each goes through
 * the page's client behind the page's one write gate, so a second press while a write is on its way sends nothing,
 * and each ends in an event the page's reducer applies.
 *
 * - The drawer sends nothing while the form finds a fault; it says so instead.
 * - A refusal the page knows becomes the fault of the field it concerns; a refusal it does not know, and any failure,
 *   become the page's error strip. A refusal the page does not know is worded like a rejected request, with the
 *   refusal's code as the reason.
 * - A rename to the name the menu has sends nothing and leaves the rename.
 * - A menu created while the page has an editor is opened there, unless the drawer was closed meanwhile.
 * - A row opens its menu in the editor when the page has one; otherwise it opens nothing.
 */
import { settle, type RequestFailure } from '@hryvinskyi/admin-ui';
import { editorAddress } from '../domain/editor-address.ts';
import type { MenuRow, MenusData } from '../domain/model.ts';
import { checkNewMenu, hasFault, newMenuRequest, NO_FAULTS, type NameFault, type NewMenuFaults } from '../domain/new-menu.ts';
import { copiedResult, deletedResult, renameCheck, type ActionResult, type RenameCheck, type RenameCheckCode } from '../domain/row-actions.ts';
import { createDrawerOf, menusOf, type MenusScreen, type ScreenEvent } from './menus-screen.ts';
import type { MenusPageClient, WriteAnswer, WriteRefused } from './ports.ts';
import type { WriteGate } from './write-gate.ts';

export interface MenuActionDeps {
    readonly client: MenusPageClient;
    readonly gate: WriteGate;
    dispatch(event: ScreenEvent): void;
    /** The page as it stands now. */
    current(): MenusScreen;
    /** Goes to another screen of the admin. */
    open(address: string): void;
}

/** The refusals that concern the name, each to the name's fault. */
const NAME_REFUSALS: ReadonlyMap<string, (refused: WriteRefused) => NameFault> = new Map([
    ['name_missing', (): NameFault => ({ code: 'nameMissing' })],
    ['name_too_long', (): NameFault => ({ code: 'nameTooLong' })],
    ['identifier_taken', (refused: WriteRefused): NameFault => ({ code: 'identifierTaken', identifier: refused.identifier })],
]);

/** The refusals of a new menu the form shows as its faults: the name's, and no store view for a header menu. */
const FORM_REFUSALS: ReadonlyMap<string, (refused: WriteRefused) => NewMenuFaults> = new Map([
    ...[...NAME_REFUSALS].map(([code, fault]) =>
        [code, (refused: WriteRefused): NewMenuFaults => ({ ...NO_FAULTS, name: fault(refused) })] as const),
    ['no_store_view', (): NewMenuFaults => ({ ...NO_FAULTS, stores: { code: 'noStoreView' } })],
]);

/** A refusal the page has no field for: shown as a request the server rejected, for that reason. */
const unknownRefusal = (refused: WriteRefused): RequestFailure => ({ kind: 'rejected', reason: refused.refusal });

const nameOf = (data: MenusData, id: number, fallback: string): string =>
    data.menus.find((menu) => menu.id === id)?.name ?? fallback;

/**
 * Runs one write through the gate: nothing when another is on its way; otherwise the start, then what the answer
 * comes to — done, refused, or failed.
 */
async function write<T>(
    deps: MenuActionDeps,
    work: (signal: AbortSignal) => Promise<WriteAnswer<T>>,
    outcomes: {
        done(answer: Extract<WriteAnswer<T>, { readonly kind: 'done' }>): void;
        refused(refused: WriteRefused): void;
        failed(failure: RequestFailure): void;
    },
): Promise<void> {
    const running = deps.gate.run(work);
    if (running === null) {
        return;
    }
    deps.dispatch({ type: 'writeStarted' });
    settle(await running, {
        done: (answer) => (answer.kind === 'refused' ? outcomes.refused(answer) : outcomes.done(answer)),
        failed: outcomes.failed,
    });
}

/** Sends the drawer's form, or says what is wrong with it. */
export async function submitNewMenu(deps: MenuActionDeps): Promise<void> {
    const screen = deps.current();
    const drawer = createDrawerOf(screen);
    if (drawer === null || screen.sending) {
        return;
    }
    const { serial, form } = drawer;
    if (hasFault(checkNewMenu(form, menusOf(screen)))) {
        deps.dispatch({ type: 'submitTried', serial });
        return;
    }
    await write(deps, (signal) => deps.client.create(newMenuRequest(form), signal), {
        done: ({ data, id }) => {
            const result: ActionResult = { code: 'created', name: nameOf(data, id, form.name.trim()) };
            const stillOpen = createDrawerOf(deps.current())?.serial === serial;
            deps.dispatch({ type: 'created', serial, data, result });
            const editor = editorAddress(data, id);
            if (stillOpen && editor !== null) {
                deps.open(editor);
            }
        },
        refused: (refused) => {
            const faults = FORM_REFUSALS.get(refused.refusal);
            deps.dispatch(faults === undefined
                ? { type: 'createFailed', serial, failure: unknownRefusal(refused) }
                : { type: 'createRefused', serial, faults: faults(refused) });
        },
        failed: (failure) => deps.dispatch({ type: 'createFailed', serial, failure }),
    });
}

const failedRow = (deps: MenuActionDeps) => (failure: RequestFailure): void => deps.dispatch({ type: 'rowFailed', failure });

const refusedRow = (deps: MenuActionDeps) => (refused: WriteRefused): void =>
    deps.dispatch({ type: 'rowFailed', failure: unknownRefusal(refused) });

/** What a rename typed in a row comes to before anything is sent. */
const RENAMES: { readonly [C in RenameCheckCode]: (deps: MenuActionDeps, row: MenuRow, check: RenameCheck<C>) => Promise<void> } = {
    same: async (deps) => deps.dispatch({ type: 'rowLeft' }),
    fault: async (deps, row, check) => deps.dispatch({ type: 'renameRefused', id: row.id, fault: check.fault }),
    send: (deps, row, check) => write(deps, (signal) => deps.client.rename(row.id, check.name, signal), {
        done: ({ data }) => {
            const renamed = data.menus.find((menu) => menu.id === row.id);
            deps.dispatch({
                type: 'rowDone',
                id: row.id,
                data,
                result: { code: 'renamed', name: renamed?.name ?? check.name, identifier: renamed?.code ?? row.code },
            });
        },
        refused: (refused) => {
            const fault = NAME_REFUSALS.get(refused.refusal);
            deps.dispatch(fault === undefined
                ? { type: 'rowFailed', failure: unknownRefusal(refused) }
                : { type: 'renameRefused', id: row.id, fault: fault(refused) });
        },
        failed: failedRow(deps),
    }),
};

function renamed<C extends RenameCheckCode>(deps: MenuActionDeps, row: MenuRow, check: RenameCheck<C>): Promise<void> {
    return RENAMES[check.code](deps, row, check);
}

/** Sends the name typed in the row being renamed, when it is a new one. */
export async function saveRename(deps: MenuActionDeps): Promise<void> {
    const screen = deps.current();
    const focus = screen.row;
    if (focus === null || focus.mode !== 'renaming' || screen.sending) {
        return;
    }
    const row = menusOf(screen).find((menu) => menu.id === focus.id);
    if (row === undefined) {
        return;
    }
    await renamed(deps, row, renameCheck(row, focus.name));
}

/** Copies a menu. */
export function duplicateMenu(deps: MenuActionDeps, row: MenuRow): Promise<void> {
    return write(deps, (signal) => deps.client.duplicate(row.id, signal), {
        done: ({ data }) => deps.dispatch({ type: 'rowDone', id: row.id, data, result: copiedResult(row) }),
        refused: refusedRow(deps),
        failed: failedRow(deps),
    });
}

/** Deletes a menu, once the person said yes in its row. */
export function deleteMenu(deps: MenuActionDeps, row: MenuRow): Promise<void> {
    return write(deps, (signal) => deps.client.remove(row.id, signal), {
        done: ({ data, stores }) => deps.dispatch({ type: 'rowDone', id: row.id, data, result: deletedResult(row, stores) }),
        refused: refusedRow(deps),
        failed: failedRow(deps),
    });
}

/** Opens a menu in the editor; nothing when the page has none to open it in. */
export function openEditor(deps: MenuActionDeps, row: MenuRow): void {
    const screen = deps.current();
    const editor = screen.page.status === 'ready' ? editorAddress(screen.page.data, row.id) : null;
    if (editor !== null) {
        deps.open(editor);
    }
}
