/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page with what a person is doing on it: the list (loading, ready or failed), the drawer open over it —
 * "New menu" or "Import a menu" —, the one row something is happening in, the message the page shows, and whether a
 * write is on its way.
 *
 * - An action's answer puts the server's fresh menus in the list whatever else happened meanwhile, and what came of it
 *   is always told. A drawer closes with the answer it waited for, and shows a failure of its own; once the person
 *   closed it, its result and its failure are told above the list. Another drawer opened meanwhile is left as it is.
 * - A refusal the page knows becomes the fault of the field it concerns and keeps the form as filled in; any other
 *   failure keeps the form too.
 * - The drawer "Import a menu" follows the file through its moments (the domain's import); the text read from the file
 *   is kept with it, to be imported as it was read. An import that failed keeps the file and the choices made.
 * - The faults of the name show as soon as they are true; that no store view is ticked shows once a submit was tried.
 *   A fault the server sent stays until the form changes.
 *
 * Every event has its own handler in an exhaustive map; the list's own events are the list's reducer's.
 */
import type { RequestFailure } from '@hryvinskyi/admin-ui';
import { NO_FILE, stepImport, type FileFacts, type ImportEvent, type ImportPreview, type ImportRefusal, type ImportState, type LinkChoice } from '../domain/menu-import.ts';
import type { MenuRow, MenusData } from '../domain/model.ts';
import { checkNewMenu, NO_FAULTS, startNewMenu, type NameFault, type NewMenuFaults, type NewMenuForm } from '../domain/new-menu.ts';
import type { ActionResult, RowFocus } from '../domain/row-actions.ts';
import { openMenus, reduceMenus, type MenusPageState } from './menus-state.ts';
import type { MenusPageClient } from './ports.ts';

interface Drawers {
    /** The drawer "New menu". */
    create: {
        readonly form: NewMenuForm;
        readonly saved: { readonly id: number; readonly name: string } | null;
        /** A submit was tried: the store views' fault shows. */
        readonly tried: boolean;
        /** What the server refused, until the form changes. */
        readonly refused: NewMenuFaults;
    };
    /** The drawer "Import a menu": the file's moment, and its text once read. */
    import: {
        readonly state: ImportState;
        readonly text: string;
    };
}

export type DrawerKind = keyof Drawers;

/** What every drawer has: its serial tells it apart from the ones opened before it. */
interface DrawerFrame {
    readonly serial: number;
    /** A failure of the drawer's own work that it has no field for; null when there is none. */
    readonly failure: RequestFailure | null;
}

/** A drawer over the list. */
export type MenusDrawer<K extends DrawerKind = DrawerKind> =
    { [P in K]: { readonly kind: P } & DrawerFrame & Drawers[P] }[K];

export type CreateDrawer = MenusDrawer<'create'>;
export type ImportDrawer = MenusDrawer<'import'>;

interface PageMessages {
    done: { readonly result: ActionResult };
    failed: { readonly failure: RequestFailure };
}

export type PageMessageTone = keyof PageMessages;

/** What the page says above its columns: what an action did, or why it failed. A drawer says its own failures itself. */
export type PageMessage<K extends PageMessageTone = PageMessageTone> = { [P in K]: { readonly tone: P } & PageMessages[P] }[K];

export interface MenusScreen {
    readonly page: MenusPageState;
    readonly drawer: MenusDrawer | null;
    readonly row: RowFocus | null;
    readonly message: PageMessage | null;
    /** The serial of the last drawer opened. */
    readonly serial: number;
    /** A write is on its way. */
    readonly sending: boolean;
}

interface ScreenEvents {
    retried: Record<never, never>;
    loaded: { readonly data: MenusData };
    failed: { readonly failure: RequestFailure };
    drawerOpened: { readonly name: string };
    drawerClosed: Record<never, never>;
    formChanged: { readonly form: NewMenuForm };
    submitTried: { readonly serial: number };
    writeStarted: Record<never, never>;
    created: { readonly serial: number; readonly data: MenusData; readonly result: ActionResult };
    proposalFailed: { readonly serial: number; readonly data: MenusData; readonly id: number; readonly name: string };
    /** `failure` says it when the form is no longer there to show its faults. */
    createRefused: { readonly serial: number; readonly faults: NewMenuFaults; readonly failure: RequestFailure };
    createFailed: { readonly serial: number; readonly failure: RequestFailure };
    rowMenu: { readonly id: number | null };
    renameOpened: { readonly id: number };
    renameTyped: { readonly name: string };
    renameRefused: { readonly id: number; readonly fault: NameFault };
    confirmOpened: { readonly id: number };
    rowLeft: Record<never, never>;
    /** A row's action was done: the fresh menus, and what the action reports. */
    rowDone: { readonly id: number; readonly data: MenusData; readonly result: ActionResult };
    rowFailed: { readonly failure: RequestFailure };
    messageDismissed: Record<never, never>;
    /** The failure an open drawer shows was dismissed. */
    failureDismissed: Record<never, never>;
    /** Something was done that changes no menu: the page says what. */
    told: { readonly result: ActionResult };
    importOpened: Record<never, never>;
    importChosen: { readonly serial: number; readonly file: FileFacts; readonly limit: number };
    importPreviewed: { readonly serial: number; readonly preview: ImportPreview; readonly text: string };
    importRefused: { readonly serial: number; readonly refusal: ImportRefusal };
    importPicked: { readonly key: string; readonly choice: LinkChoice };
    importStarted: { readonly serial: number };
    importFailed: { readonly serial: number; readonly failure: RequestFailure };
    imported: { readonly serial: number; readonly data: MenusData; readonly result: ActionResult };
}

export type ScreenEventKind = keyof ScreenEvents;

/** An event of the page: the list's own (read again, loaded, failed), and what a person did and what came of it. */
export type ScreenEvent<K extends ScreenEventKind = ScreenEventKind> =
    { [P in K]: { readonly type: P } & ScreenEvents[P] }[K];

const withList = (screen: MenusScreen, data: MenusData): MenusScreen =>
    ({ ...screen, page: { status: 'ready', data }, sending: false });

/** The drawer "New menu" when it is the one open. */
export const createDrawerOf = (screen: MenusScreen): CreateDrawer | null =>
    (screen.drawer !== null && screen.drawer.kind === 'create' ? screen.drawer : null);

/** The drawer "Import a menu" when it is the one open. */
export const importDrawerOf = (screen: MenusScreen): ImportDrawer | null =>
    (screen.drawer !== null && screen.drawer.kind === 'import' ? screen.drawer : null);

/** The screen with `message` above the list, and the drawer of `serial` closed if it is the one open. */
const finished = (screen: MenusScreen, serial: number, message: PageMessage): MenusScreen =>
    ({ ...screen, drawer: screen.drawer?.serial === serial ? null : screen.drawer, message });

/** The screen with a failure: in the drawer of `serial` while it is open, above the list once it was closed. */
function failedIn(screen: MenusScreen, serial: number, failure: RequestFailure): MenusScreen {
    const { drawer } = screen;
    return drawer !== null && drawer.serial === serial
        ? { ...screen, sending: false, drawer: { ...drawer, failure } }
        : { ...screen, sending: false, message: { tone: 'failed', failure } };
}

/** The screen with nothing said, above the list or in the drawer. */
const silent = (screen: MenusScreen): MenusScreen =>
    ({ ...screen, message: null, drawer: screen.drawer === null ? null : { ...screen.drawer, failure: null } });

/** The screen changed by `change` while the drawer "New menu" of `serial` is open; otherwise left as it is. */
function inDrawer(screen: MenusScreen, serial: number, change: (drawer: CreateDrawer) => Partial<MenusScreen>): MenusScreen {
    const drawer = createDrawerOf(screen);
    return drawer !== null && drawer.serial === serial ? { ...screen, ...change(drawer) } : screen;
}

/** The screen changed by `change` while the drawer "Import a menu" of `serial` is open; otherwise left as it is. */
function inImport(screen: MenusScreen, serial: number, change: (drawer: ImportDrawer) => Partial<MenusScreen>): MenusScreen {
    const drawer = importDrawerOf(screen);
    return drawer !== null && drawer.serial === serial ? { ...screen, ...change(drawer) } : screen;
}

/** The open import's drawer after `event`. */
const stepped = (drawer: ImportDrawer, event: ImportEvent): ImportDrawer => ({ ...drawer, state: stepImport(drawer.state, event) });

/** The row focus of `id` in `mode`, or nothing when the row is elsewhere. */
const focusOf = (screen: MenusScreen, id: number): RowFocus | null => (screen.row !== null && screen.row.id === id ? screen.row : null);

function openDrawer(screen: MenusScreen, name: string): MenusScreen {
    if (screen.page.status !== 'ready' || !screen.page.data.may.change) {
        return screen;
    }
    const serial = screen.serial + 1;
    return {
        ...screen,
        serial,
        drawer: {
            kind: 'create',
            serial,
            failure: null,
            form: startNewMenu(screen.page.data, name),
            saved: null,
            tried: false,
            refused: NO_FAULTS,
        },
        row: null,
        message: null,
    };
}

const rowOf = (screen: MenusScreen, id: number): MenuRow | undefined => menusOf(screen).find((menu) => menu.id === id);

const handlers: { readonly [K in ScreenEventKind]: (screen: MenusScreen, event: ScreenEvent<K>) => MenusScreen } = {
    retried: (screen, event) => ({ ...screen, page: reduceMenus(screen.page, event) }),
    loaded: (screen, event) => ({ ...screen, page: reduceMenus(screen.page, event) }),
    failed: (screen, event) => ({ ...screen, page: reduceMenus(screen.page, event) }),
    drawerOpened: (screen, event) => openDrawer(screen, event.name),
    drawerClosed: (screen) => ({ ...screen, drawer: null }),
    formChanged: (screen, event) => {
        const drawer = createDrawerOf(screen);
        return drawer === null ? screen : { ...screen, drawer: { ...drawer, form: event.form, refused: NO_FAULTS } };
    },
    submitTried: (screen, event) => inDrawer(screen, event.serial, (drawer) => ({ drawer: { ...drawer, tried: true } })),
    writeStarted: (screen) => ({ ...silent(screen), sending: true }),
    created: (screen, event) =>
        finished(withList(screen, event.data), event.serial, { tone: 'done', result: event.result }),
    // The drawer stays open while AI Models is asked, so the menu it saved is told there.
    proposalFailed: (screen, event) => inDrawer(withList(screen, event.data), event.serial, (drawer) => ({
        drawer: { ...drawer, saved: { id: event.id, name: event.name } },
    })),
    createRefused: (screen, event) => (createDrawerOf(screen)?.serial === event.serial
        ? inDrawer({ ...screen, sending: false }, event.serial, (drawer) => ({
            drawer: { ...drawer, tried: true, refused: event.faults },
        }))
        : failedIn(screen, event.serial, event.failure)),
    createFailed: (screen, event) => failedIn(screen, event.serial, event.failure),
    rowMenu: (screen, event) => ({ ...screen, row: event.id === null ? null : { id: event.id, mode: 'menu' } }),
    renameOpened: (screen, event) => {
        const row = rowOf(screen, event.id);
        return row === undefined ? screen : { ...screen, row: { id: row.id, mode: 'renaming', name: row.name, fault: null } };
    },
    renameTyped: (screen, event) => (screen.row === null || screen.row.mode !== 'renaming'
        ? screen
        : { ...screen, row: { ...screen.row, name: event.name, fault: null } }),
    renameRefused: (screen, event) => {
        const focus = focusOf(screen, event.id);
        const next = { ...screen, sending: false };
        return focus === null || focus.mode !== 'renaming' ? next : { ...next, row: { ...focus, fault: event.fault } };
    },
    confirmOpened: (screen, event) => ({ ...screen, row: { id: event.id, mode: 'confirming' } }),
    rowLeft: (screen) => ({ ...screen, row: null }),
    rowDone: (screen, event) => ({
        ...withList(screen, event.data),
        row: focusOf(screen, event.id) === null ? screen.row : null,
        message: { tone: 'done', result: event.result },
    }),
    rowFailed: (screen, event) => ({ ...screen, sending: false, message: { tone: 'failed', failure: event.failure } }),
    messageDismissed: (screen) => ({ ...screen, message: null }),
    failureDismissed: (screen) => (screen.drawer === null ? screen : { ...screen, drawer: { ...screen.drawer, failure: null } }),
    told: (screen, event) => ({ ...screen, message: { tone: 'done', result: event.result } }),
    importOpened: (screen) => {
        if (screen.page.status !== 'ready') {
            return screen;
        }
        const serial = screen.serial + 1;
        return { ...screen, serial, drawer: { kind: 'import', serial, failure: null, state: NO_FILE, text: '' }, row: null, message: null };
    },
    importChosen: (screen, event) => inImport(screen, event.serial, (drawer) => ({
        drawer: { ...stepped(drawer, { type: 'chosen', file: event.file, limit: event.limit }), text: '', failure: null },
    })),
    importPreviewed: (screen, event) => inImport(screen, event.serial, (drawer) => ({
        drawer: { ...stepped(drawer, { type: 'previewed', preview: event.preview }), text: event.text },
    })),
    importRefused: (screen, event) => inImport(screen, event.serial, (drawer) => ({
        drawer: stepped(drawer, { type: 'refused', refusal: event.refusal }),
    })),
    importPicked: (screen, event) => {
        const drawer = importDrawerOf(screen);
        return drawer === null ? screen : { ...screen, drawer: stepped(drawer, { type: 'picked', key: event.key, choice: event.choice }) };
    },
    importStarted: (screen, event) => inImport({ ...silent(screen), sending: true }, event.serial, (drawer) => ({
        drawer: stepped(drawer, { type: 'started' }),
    })),
    importFailed: (screen, event) => failedIn(
        inImport(screen, event.serial, (drawer) => ({ drawer: stepped(drawer, { type: 'failed' }) })),
        event.serial,
        event.failure,
    ),
    imported: (screen, event) =>
        finished(withList(screen, event.data), event.serial, { tone: 'done', result: event.result }),
};

export function reduceScreen<K extends ScreenEventKind>(screen: MenusScreen, event: ScreenEvent<K>): MenusScreen {
    return handlers[event.type](screen, event);
}

/** The reducer the page's hook holds. */
export const screenReducer = (screen: MenusScreen, event: ScreenEvent): MenusScreen => reduceScreen(screen, event);

export function openScreen(client: MenusPageClient, report: (error: unknown) => void, name = ''): MenusScreen {
    const page = openMenus(client, report);
    const screen: MenusScreen = { page, drawer: null, row: null, message: null, serial: 0, sending: false };
    return page.status === 'ready' && page.data.create ? openDrawer(screen, name) : screen;
}

/** The menus the page shows; none while the list is not there. */
export const menusOf = (screen: MenusScreen): readonly MenuRow[] => (screen.page.status === 'ready' ? screen.page.data.menus : []);

/**
 * The faults the drawer shows: what the server refused, else what the form finds — the name's at once, the store
 * views' once a submit was tried.
 */
export function drawerFaults(drawer: CreateDrawer, menus: readonly MenuRow[]): NewMenuFaults {
    const found = checkNewMenu(drawer.form, menus);
    return {
        name: drawer.refused.name ?? found.name,
        stores: drawer.refused.stores ?? (drawer.tried ? found.stores : null),
    };
}
