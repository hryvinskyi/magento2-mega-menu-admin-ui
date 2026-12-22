/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The side column, the list turned around: which menu each store view's header shows (or the theme's own) with the
 * store view's theme; the switches coming up, or that nothing is scheduled; and moving a menu between shops, with
 * "Export all" for an admin who may change menus, pressable once there is a menu to export. While the list is not
 * loaded, the store views are named with their themes and no menu beside them, and nothing is said about what is
 * coming up: neither is known.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Button, LinkButton, Panel, usePage } from '@hryvinskyi/admin-ui';
import type { MenusPageState } from '../application/menus-state.ts';
import type { ServedStore, StoreHeader, Upcoming } from '../domain/model.ts';
import { themeLine, upcomingLine } from './row-lines.ts';

export interface SidePanelsProps {
    readonly state: MenusPageState;
    /** The shop's store views, named while the menus are not there. */
    readonly stores: readonly ServedStore[];
}

export interface TransferPanelProps {
    readonly state: MenusPageState;
    /** Whether the admin may change menus: "Export all" is offered. */
    readonly canChange: boolean;
    readonly onExportAll: () => void;
}

/** A store view with its theme, and between them what its header shows, when that is known. */
function StoreRow({ store, children }: { readonly store: ServedStore; readonly children?: ComponentChildren }): JSX.Element {
    const theme = themeLine(store.theme === null ? [] : [store.theme], usePage().translator);
    return (
        <li class="mega-menu-menus__view">
            <span class="mega-menu-menus__view-name">{store.name}</span>
            {children}
            {theme === '' ? null : <span class="mega-menu-menus__view-theme">{theme}</span>}
        </li>
    );
}

function HeaderRow({ header }: { readonly header: StoreHeader }): JSX.Element {
    const { t } = usePage().translator;
    const menu = header.active && header.enabled ? header.menu : null;
    const without = header.enabled ? 'menus.headers.own' : 'menus.headers.disabled';
    return (
        <StoreRow store={header}>
            <span class="mega-menu-menus__view-menu" data-own={menu === null ? 'true' : 'false'}>
                {menu?.name ?? t(header.active ? without : 'menus.headers.closed')}
            </span>
        </StoreRow>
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
                        : stores.map((store) => <StoreRow key={store.id} store={store} />)}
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

interface UpcomingProps {
    readonly state: MenusPageState;
    readonly versions: string | null;
}

function UpcomingPanel({ state, versions }: UpcomingProps): JSX.Element {
    const { t } = usePage().translator;
    return (
        <div class="mega-menu-menus__panel">
            <Panel title={t('menus.upcoming.title')} icon="event">
                {state.status === 'ready' ? <UpcomingList upcoming={state.data.upcoming} /> : null}
                {versions !== null ? (
                    <LinkButton variant="link" forward href={versions}>{t('menus.upcoming.all')}</LinkButton>
                ) : null}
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

export function SidePanels({ state, stores, versions, canChange, onExportAll }: SidePanelsProps & TransferPanelProps & UpcomingProps): JSX.Element {
    return (
        <>
            <HeadersPanel state={state} stores={stores} />
            <UpcomingPanel state={state} versions={versions} />
            <TransferPanel state={state} canChange={canChange} onExportAll={onExportAll} />
        </>
    );
}
