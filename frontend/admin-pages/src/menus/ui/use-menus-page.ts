/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the Menus page's screen to the page's client: it opens on the menus the page was printed with; reading them
 * again (Try again) goes through one latest request, so a newer reading drops the answer of the one before it; the
 * actions on a menu and the import go through one write gate, so a second press while a write is on its way sends
 * nothing. Reading a file to import goes through a latest request of its own, which closing the drawer cancels; an
 * export downloads through a gate of its own. Leaving the page aborts every request in flight. Why a request failed
 * goes to the logger; the person reads the page's own words.
 */
import { useEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import type { LinkChoice } from '../domain/menu-import.ts';
import type { MenuRow } from '../domain/model.ts';
import type { NewMenuForm } from '../domain/new-menu.ts';
import { askAgain, deleteMenu, duplicateMenu, saveRename, startCatalogue, submitNewMenu, type MenuActionDeps } from '../application/menu-actions.ts';
import { chooseImportFile, exportEveryMenu, exportMenu, runImport, type TransferDeps } from '../application/menu-transfers.ts';
import { reloadMenus } from '../application/menus-state.ts';
import { openScreen, screenReducer, type MenusScreen } from '../application/menus-screen.ts';
import type { ChosenFile, Downloads, MenuExports, MenusPageClient } from '../application/ports.ts';
import { createWriteGate } from '../application/write-gate.ts';

const UNREADABLE = 'The menus could not be read.';
const UNWRITTEN = 'A change to the menus failed.';
const UNREAD_FILE = 'A file to import could not be read.';
const UNEXPORTED = 'An export of menus failed.';

/** What moving menus between shops reaches besides the page's client. */
export interface TransferPorts {
    readonly exports: MenuExports;
    readonly downloads: Downloads;
}

/** What a person can do on the page. */
export interface MenusPageActions {
    retry(): void;
    /** Opens the drawer "New menu", its name filled in with `name`. */
    openDrawer(name: string): void;
    closeDrawer(): void;
    changeForm(form: NewMenuForm): void;
    submit(): void;
    startCatalogue(): void;
    openVersions(address: string): void;
    /** Asks AI Models again for a draft it failed to make. */
    askAgain(row: MenuRow): void;
    /** Opens a row's menu, or closes the one open (null). */
    toggleMenu(id: number | null): void;
    startRename(id: number): void;
    typeRename(name: string): void;
    saveRename(): void;
    duplicate(row: MenuRow): void;
    askDelete(id: number): void;
    confirmDelete(row: MenuRow): void;
    /** Leaves what is happening in a row: its menu, its rename, its question. */
    leaveRow(): void;
    dismissMessage(): void;
    /** Dismisses the failure the open drawer shows. */
    dismissFailure(): void;
    /** Opens the drawer "Import a menu". */
    openImport(): void;
    chooseFile(file: ChosenFile): void;
    pickChoice(key: string, choice: LinkChoice): void;
    runImport(): void;
    exportMenu(row: MenuRow): void;
    exportAll(): void;
}

export interface MenusPageControls {
    readonly screen: MenusScreen;
    readonly actions: MenusPageActions;
}

export function useMenusPage(
    client: MenusPageClient,
    ports: TransferPorts,
    logger: Logger,
    open: (address: string) => void,
    firstName: string,
): MenusPageControls {
    const [screen, dispatch] = useReducer(
        screenReducer,
        client,
        (printed: MenusPageClient) => openScreen(printed, (error) => logger.error(UNREADABLE, error), firstName),
    );
    const latest = useRef(screen);
    latest.current = screen;
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNREADABLE, error)), [logger]);
    const gate = useMemo(() => createWriteGate((error: unknown): void => logger.error(UNWRITTEN, error)), [logger]);
    const previews = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNREAD_FILE, error)), [logger]);
    const files = useMemo(() => createWriteGate((error: unknown): void => logger.error(UNEXPORTED, error)), [logger]);
    useEffect(() => () => {
        request.cancel();
        gate.cancel();
        previews.cancel();
        files.cancel();
    }, [request, gate, previews, files]);

    const actions = useMemo((): MenusPageActions => {
        const deps: MenuActionDeps = { client, gate, dispatch, current: () => latest.current, open };
        const transfers: TransferDeps = {
            client,
            gate,
            previews,
            files,
            exports: ports.exports,
            downloads: ports.downloads,
            dispatch,
            current: () => latest.current,
        };
        return {
            retry: () => void reloadMenus(client, request, dispatch),
            openDrawer: (name) => dispatch({ type: 'drawerOpened', name }),
            closeDrawer: () => {
                previews.cancel();
                dispatch({ type: 'drawerClosed' });
            },
            changeForm: (form) => dispatch({ type: 'formChanged', form }),
            submit: () => void submitNewMenu(deps),
            startCatalogue: () => void startCatalogue(deps, firstName),
            openVersions: open,
            askAgain: (row) => void askAgain(deps, row),
            toggleMenu: (id) => dispatch({ type: 'rowMenu', id }),
            startRename: (id) => dispatch({ type: 'renameOpened', id }),
            typeRename: (name) => dispatch({ type: 'renameTyped', name }),
            saveRename: () => void saveRename(deps),
            duplicate: (row) => void duplicateMenu(deps, row),
            askDelete: (id) => dispatch({ type: 'confirmOpened', id }),
            confirmDelete: (row) => void deleteMenu(deps, row),
            leaveRow: () => dispatch({ type: 'rowLeft' }),
            dismissMessage: () => dispatch({ type: 'messageDismissed' }),
            dismissFailure: () => dispatch({ type: 'failureDismissed' }),
            openImport: () => dispatch({ type: 'importOpened' }),
            chooseFile: (file) => void chooseImportFile(transfers, file),
            pickChoice: (key, choice) => dispatch({ type: 'importPicked', key, choice }),
            runImport: () => void runImport(transfers),
            exportMenu: (row) => void exportMenu(transfers, row),
            exportAll: () => void exportEveryMenu(transfers),
        };
    }, [client, ports, gate, request, previews, files, open, firstName]);

    return { screen, actions };
}
