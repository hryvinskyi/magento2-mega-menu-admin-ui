/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page: the module's header with "Import" and "New menu", and the tabs; the page's message strip, saying
 * what an action did or why it failed; then the card of menus beside the side column; and the drawer open over them —
 * "New menu" or "Import a menu" —, each drawn by its kind. The page opens on the menus it was printed with; Try again
 * reads them again.
 *
 * "Import" and "New menu" are offered to an admin who may change menus — as the list says once it is there, as the
 * page's document says while it is not — and can be pressed once the list is there.
 */
import type { JSX } from 'preact';
import {
    Button,
    Columns,
    failureText,
    MessageStrip,
    PageMain,
    PageShell,
    useKit,
    usePage,
    type Logger,
    type ModuleShell,
    type RequestFailure,
    type Translator,
} from '@hryvinskyi/admin-ui';
import {
    drawerFaults,
    menusOf,
    type DrawerKind,
    type MenusDrawer,
    type MenusScreen,
    type PageMessage,
    type PageMessageTone,
} from '../application/menus-screen.ts';
import type { FindLaterFindings, MenusPageClient } from '../application/ports.ts';
import { isUnread } from '../domain/menu-import.ts';
import type { MenusData, ServedStore } from '../domain/model.ts';
import { ImportDrawer } from './ImportDrawer.tsx';
import { resultLine } from './menu-sentences.ts';
import { MenusCard } from './MenusCard.tsx';
import { NewMenuDrawer } from './NewMenuDrawer.tsx';
import { SidePanels } from './SidePanels.tsx';
import { useMenusPage, type MenusPageActions, type TransferPorts } from './use-menus-page.ts';
import { useLaterFindings } from './use-later-findings.ts';

/** The header's "New menu", where the focus returns when its drawer closes. */
const NEW_MENU_ID = 'mega-menu-menus-new';

/** The header's "Import", where the focus returns when its drawer closes. */
const IMPORT_ID = 'mega-menu-menus-import';

export interface MenusPageProps {
    readonly shell: ModuleShell;
    /** The shop's store views, named while the menus are not there. */
    readonly stores: readonly ServedStore[];
    /** Whether the page's document says the admin may change menus. */
    readonly mayChange: boolean;
    readonly client: MenusPageClient;
    readonly later: FindLaterFindings;
    readonly transfers: TransferPorts;
    readonly logger: Logger;
    readonly open: (address: string) => void;
}

/** What a drawer is drawn from besides itself. */
interface DrawerView {
    readonly screen: MenusScreen;
    readonly data: MenusData;
    readonly actions: MenusPageActions;
    /** The drawer's failure, worded; null when there is none. */
    readonly failure: string | null;
}

/** Each drawer, drawn by its kind. */
const DRAWERS: { readonly [K in DrawerKind]: (drawer: MenusDrawer<K>, view: DrawerView) => JSX.Element } = {
    create: (drawer, { screen, data, actions, failure }) => (
        <NewMenuDrawer
            drawer={drawer}
            data={data}
            faults={drawerFaults(drawer, menusOf(screen))}
            sending={screen.sending}
            failure={failure}
            returnFocusId={NEW_MENU_ID}
            onChange={actions.changeForm}
            onSubmit={actions.submit}
            onClose={actions.closeDrawer}
            onDismissFailure={actions.dismissFailure}
        />
    ),
    import: (drawer, { screen, actions, failure }) => (
        <ImportDrawer
            drawer={drawer}
            sending={screen.sending}
            failure={failure}
            returnFocusId={IMPORT_ID}
            onChoose={actions.chooseFile}
            onPick={actions.pickChoice}
            onRun={actions.runImport}
            onClose={actions.closeDrawer}
            onDismissFailure={actions.dismissFailure}
        />
    ),
};

const drawnDrawer = <K extends DrawerKind>(drawer: MenusDrawer<K>, view: DrawerView): JSX.Element =>
    DRAWERS[drawer.kind](drawer, view);

/** A failure in the kit's words, or in the page's own for one the kit has no words for. */
const failureLine = (failure: RequestFailure, words: Translator, kit: Translator, own = 'menus.action.failed'): string =>
    failureText(failure, kit, words.t(own));

/** The page's own words for a drawer's failure: reading a file changes nothing, so it is no change that failed. */
const ownWords = (drawer: MenusDrawer): string =>
    (drawer.kind === 'import' && isUnread(drawer.state) ? 'menus.import.unread' : 'menus.action.failed');

/** What each message says, in its tone. */
const MESSAGES: { readonly [T in PageMessageTone]: (message: PageMessage<T>, words: Translator, kit: Translator) => string } = {
    done: (message, words) => resultLine(message.result, words),
    failed: (message, words, kit) => failureLine(message.failure, words, kit),
};

const STRIP_TONES = { done: 'success', failed: 'error' } as const satisfies Readonly<Record<PageMessageTone, 'success' | 'error'>>;

const said = <T extends PageMessageTone>(message: PageMessage<T>, words: Translator, kit: Translator): string =>
    MESSAGES[message.tone](message, words, kit);

export function MenusPage({ shell, stores, mayChange, client, later, transfers, logger, open }: MenusPageProps): JSX.Element {
    const { translator } = usePage();
    const kit = useKit().translator;
    const { t } = translator;
    const { screen, actions } = useMenusPage(client, transfers, logger, open, t('menus.create.firstName'));
    const page = screen.page;
    const found = useLaterFindings(later, menusOf(screen), logger);
    const versions = page.status === 'ready' ? page.data.versions : shell.nav.find((tab) => tab.code === 'versions')?.url ?? null;
    const canChange = page.status === 'ready' ? page.data.may.change : mayChange;
    const openDrawer = (): void => actions.openDrawer(t('menus.create.firstName'));
    const message = screen.message;
    const review = message?.tone === 'done' && message.result.code === 'queued' ? message.result.review : null;
    const drawer = screen.drawer;

    return (
        <PageShell
            shell={shell}
            icon="menu_open"
            actions={canChange ? (
                <>
                    <Button variant="quiet" icon="upload" id={IMPORT_ID} disabled={page.status !== 'ready'} onClick={actions.openImport}>
                        {t('menus.action.import')}
                    </Button>
                    <Button variant="primary" icon="add" id={NEW_MENU_ID} disabled={page.status !== 'ready'} onClick={openDrawer}>
                        {t('menus.action.new')}
                    </Button>
                </>
            ) : undefined}
        >
            <PageMain>
                {message === null ? null : (
                    <div class="mega-menu-menus__message">
                        <MessageStrip
                            tone={STRIP_TONES[message.tone]}
                            onDismiss={actions.dismissMessage}
                            link={review === null ? undefined : { label: t('menus.result.review'), href: review }}
                        >
                            {said(message, translator, kit)}
                        </MessageStrip>
                    </div>
                )}
                <Columns aside={(
                    <SidePanels state={page} stores={stores} versions={versions} canChange={canChange} onExportAll={actions.exportAll} />
                )}>
                    <MenusCard screen={screen} later={found} canChange={canChange} actions={actions} onStart={openDrawer} />
                </Columns>
            </PageMain>
            {drawer === null || page.status !== 'ready'
                ? null
                : drawnDrawer(drawer, {
                    screen,
                    data: page.data,
                    actions,
                    failure: drawer.failure === null ? null : failureLine(drawer.failure, translator, kit, ownWords(drawer)),
                })}
        </PageShell>
    );
}
