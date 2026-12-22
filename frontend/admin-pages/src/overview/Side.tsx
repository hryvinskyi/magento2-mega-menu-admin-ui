/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Icon, Panel, usePage } from '@hryvinskyi/admin-ui';
import type { Facts, View } from './document.ts';
import { statusOf } from './wording/status.ts';

function More({ href, label }: { href: string; label: string }) {
    return <a class="hui-button hui-button--link hui-button--anchor" href={href}>{label}<Icon name="arrow_forward" size={14} /></a>;
}

/** What is live and what takes over from it, for the menu the page is about. */
export function Status({ facts, versions }: { facts: Facts; versions: string | null }) {
    const { translator } = usePage();
    if (!facts.menu) return null;
    const { tone, word, note, lines } = statusOf(facts.menu, facts.live, facts.course, translator);
    return <section class="hui-panel" data-mm-status=""><div class="hui-panel__body">
        <div class="hui-status" data-state={tone}>
            <div class="hui-status__summary">
                <span class="hui-status__tile"><Icon name={tone === 'ok' ? 'check_circle' : 'info'} filled size={22} /></span>
                <div class="hui-status__words">
                    <span class="hui-status__word">{word}</span><span class="hui-status__note">{note}</span>
                </div>
            </div>
            {lines.map(({ label, text }) => <div class="hui-status__line" key={label}>
                <span class="hui-status__label">{label}</span><span class="mmo-line">{text}</span>
            </div>)}
            {versions && <More href={versions} label={translator.t('overview.versions')} />}
        </div>
    </div></section>;
}

interface StoresProps {
    readonly views: readonly View[];
    /** The menu the page is about; another one has an overview of its own. */
    readonly focus: number | null;
    readonly address: (menu: number, store: number) => string | null;
    readonly visit: (href: string) => void;
}

/** Every store view with the menu in its header and the theme that draws it. */
export function StoreViews({ views, focus, address, visit }: StoresProps) {
    const { t } = usePage().translator;
    return <div class="mmo-views"><Panel title={t('overview.stores')} icon="language">
        {views.map(({ id, name, theme, menu }) => {
            const href = menu && menu.id !== focus ? address(menu.id, id) : null;
            const drawn = theme ? t(menu ? 'overview.replaced' : 'overview.own', theme)
                : t(menu ? 'overview.replacedUnnamed' : 'overview.ownUnnamed');
            return <div key={id} class="mmo-view">
                <strong>{name}</strong>
                {href ? <a href={href} onClick={event => {
                    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
                    event.preventDefault();
                    visit(href);
                }}>{menu?.name}</a> : <span>{menu?.name ?? t('overview.themeMenu')}</span>}
                <small>{drawn}</small>
            </div>;
        })}
    </Panel></div>;
}

/** The settings that decide what the rest of the page shows. */
export function Setup({ rows, settings }: { rows: Facts['setup']; settings: string | null }) {
    const { t } = usePage().translator;
    return <div class="mmo-setup"><Panel title={t('overview.setup')} icon="tune">
        <dl>{rows.map(({ label, value }) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        {settings && <More href={settings} label={t('overview.settings')} />}
    </Panel></div>;
}
