/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The side column, the list turned around: which menu each store view's header shows (or the theme's own) with the
 * store view's theme; the switches coming up, or that nothing is scheduled; and moving a menu between shops, with
 * "Export all" for an admin who may change menus, pressable once there is a menu to export. While the list is not
 * loaded, the store views are named with no menu beside them and nothing is said about what is coming up: neither is
 * known.
 */
import type { JSX } from 'preact';
import { Button, Panel, usePage, type PageStoreView } from '@hryvinskyi/admin-ui';
import type { MenusPageState } from '../application/menus-state.ts';
import type { StoreHeader, Upcoming } from '../domain/model.ts';
import { themeLine, upcomingLine } from './row-lines.ts';

export interface SidePanelsProps {
    readonly state: MenusPageState;
    /** The shop's store views, as the page's frame lists them. */
    readonly stores: readonly PageStoreView[];
}

export interface TransferPanelProps {
    readonly state: MenusPageState;
    /** Whether the admin may change menus: "Export all" is offered. */
    readonly canChange: boolean;
    readonly onExportAll: () => void;
}

function HeaderRow({ header }: { readonly header: StoreHeader }): JSX.Element {
    const { translator } = usePage();
    const theme = themeLine(header.theme === null ? [] : [header.theme], translator);
    return (
        <li class="mega-menu-menus__view">
            <span class="mega-menu-menus__view-name">{header.name}</span>
            <span class="mega-menu-menus__view-menu" data-own={header.menu === null ? 'true' : 'false'}>
                {header.menu === null ? translator.t('menus.headers.own') : header.menu.name}
            </span>
            {theme === '' ? null : <span class="mega-menu-menus__view-theme">{theme}</span>}
        </li>
    );
}

function HeadersPanel({ state, stores }: SidePanelsProps): JSX.Element {
    const { t } = usePage().translator;
    return (
        <div class="mega-menu-menus__panel">
            <Panel title={t('menus.headers.title')} icon="language">
                <ul class="mega-menu-menus__views">
                    {state.status === 'ready'
                        ? state.data.headers.map((header) => <HeaderRow key={header.id} header={header} />)
                        : stores.map((store) => (
                            <li key={store.id} class="mega-menu-menus__view">
                                <span class="mega-menu-menus__view-name">{store.name}</span>
                            </li>
                        ))}
                </ul>
                <p class="mega-menu-menus__panel-note">{t('menus.headers.note')}</p>
            </Panel>
        </div>
    );
}

function UpcomingList({ upcoming }: { readonly upcoming: readonly Upcoming[] }): JSX.Element {
    const { translator } = usePage();
    if (upcoming.length === 0) {
        return <p class="mega-menu-menus__panel-none">{translator.t('menus.upcoming.nothing')}</p>;
    }
    return (
        <ul class="mega-menu-menus__upcoming">
            {upcoming.map((entry, index) => (
                <li key={index} class="mega-menu-menus__switch">
                    <span class="mega-menu-menus__switch-day">{entry.day}</span>
                    <span class="mega-menu-menus__switch-text">{upcomingLine(entry, translator)}</span>
                </li>
            ))}
        </ul>
    );
}

function UpcomingPanel({ state }: { readonly state: MenusPageState }): JSX.Element {
    const { t } = usePage().translator;
    return (
        <div class="mega-menu-menus__panel">
            <Panel title={t('menus.upcoming.title')} icon="event">
                {state.status === 'ready' ? <UpcomingList upcoming={state.data.upcoming} /> : null}
            </Panel>
        </div>
    );
}

function TransferPanel({ state, canChange, onExportAll }: TransferPanelProps): JSX.Element {
    const { t } = usePage().translator;
    const nothing = state.status !== 'ready' || state.data.menus.length === 0;
    return (
        <Panel title={t('menus.transfer.title')} icon="swap_horiz">
            <p class="mega-menu-menus__aside-text">{t('menus.transfer.text')}</p>
            {canChange ? (
                <div class="hui-actions">
                    <Button variant="secondary" icon="download" disabled={nothing} onClick={onExportAll}>
                        {t('menus.transfer.exportAll')}
                    </Button>
                </div>
            ) : null}
        </Panel>
    );
}

export function SidePanels({ state, stores, canChange, onExportAll }: SidePanelsProps & Omit<TransferPanelProps, 'state'>): JSX.Element {
    return (
        <>
            <HeadersPanel state={state} stores={stores} />
            <UpcomingPanel state={state} />
            <TransferPanel state={state} canChange={canChange} onExportAll={onExportAll} />
        </>
    );
}
