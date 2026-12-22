/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus card: its head with how many menus there are and how many are live, and under it one of three things —
 * grey rows while the list loads, the failure with Try again (unless trying again cannot help: the session ended or
 * the role forbids the reading, which the kit words), or the list: a row per menu, or "No menu yet" when the shop
 * has none, with two ways to start for an admin who may change menus. The catalogue shortcut opens the first
 * menu in the editor. Other ways to start open the creation drawer.
 */
import type { JSX } from 'preact';
import { Button, canRetry, CardFrame, CardState, failureText, useKit, usePage, type Translator } from '@hryvinskyi/admin-ui';
import type { MenusScreen } from '../application/menus-screen.ts';
import type { MenusPageState, MenusStatus } from '../application/menus-state.ts';
import type { LaterFindings } from '../application/ports.ts';
import type { MenusPageActions } from './use-menus-page.ts';
import { editorAddress, menuAddress } from '../domain/editor-address.ts';
import { countsOf, withMoreFound } from '../domain/model.ts';
import { MenuRow } from './MenuRow.tsx';

/** The widths of the grey rows' name, line and facts, one set for each row. */
const SKELETON = [['30%', '62%', '48%'], ['26%', '54%', '40%']] as const;

export interface MenusCardProps {
    readonly screen: MenusScreen;
    /** What needs a look besides what the menus were read with. */
    readonly later: LaterFindings;
    /** Whether the admin may change menus: the ways to start and each row's menu are offered. */
    readonly canChange: boolean;
    readonly actions: MenusPageActions;
    /** Opens the drawer "New menu". */
    readonly onStart: () => void;
}

type Views<T> = { readonly [S in MenusStatus]: (state: MenusPageState<S>) => T };

function drawn<T, S extends MenusStatus>(views: Views<T>, state: MenusPageState<S>): T {
    return views[state.status](state);
}

function subtitles(words: Translator): Views<string> {
    return {
        loading: () => words.t('menus.card.loading'),
        failed: () => words.t('menus.card.unavailable'),
        ready: ({ data }) => {
            const counts = countsOf(data.menus);
            return counts.all === 0 ? words.t('menus.card.none') : words.tn('menus.card.count', counts.all, words.n(counts.live));
        },
    };
}

export function MenusCard({ screen, later, canChange, actions, onStart }: MenusCardProps): JSX.Element {
    const state = screen.page;
    const { translator } = usePage();
    const kit = useKit().translator;
    const { t } = translator;
    const bodies: Views<JSX.Element> = {
        loading: () => (
            <div class="mega-menu-menus__skeleton" aria-busy="true" aria-label={t('menus.loading')}>
                {SKELETON.map(([name, line, facts]) => (
                    <div key={name + line} class="mega-menu-menus__skeleton-row">
                        <span class="mega-menu-menus__skeleton-tile" />
                        <span class="mega-menu-menus__skeleton-words">
                            <span class="mega-menu-menus__skeleton-name" style={{ width: name }} />
                            <span class="mega-menu-menus__skeleton-line" style={{ width: line }} />
                            <span class="mega-menu-menus__skeleton-line" style={{ width: facts }} />
                        </span>
                    </div>
                ))}
            </div>
        ),
        failed: ({ failure }) => (
            <div class="mega-menu-menus__state">
                <CardState
                    kind="failed"
                    title={failureText(failure, kit, t('menus.failed.title'))}
                    text={t('menus.failed.text')}
                    action={canRetry(failure) ? { onClick: actions.retry } : undefined}
                />
            </div>
        ),
        ready: ({ data }) => (data.menus.length === 0 ? (
            <div class="mega-menu-menus__state">
                <CardState kind="empty" icon="menu_open" title={t('menus.empty.title')} text={t('menus.empty.text')} />
                {canChange ? (
                    <div class="hui-actions mega-menu-menus__starts">
                        <Button variant="primary" iconEnd="arrow_forward" busy={screen.sending} onClick={actions.startCatalogue}>
                            {t('menus.empty.catalogue')}
                        </Button>
                        <Button variant="secondary" onClick={onStart}>{t('menus.empty.other')}</Button>
                    </div>
                ) : null}
            </div>
        ) : (
            <ul class="mega-menu-menus__rows">
                {data.menus.map((row) => (
                    <MenuRow
                        key={row.id}
                        row={withMoreFound(row, later.get(row.id)?.count ?? 0)}
                        estimated={later.get(row.id)?.estimated ?? false}
                        headers={data.headers}
                        focus={screen.row !== null && screen.row.id === row.id ? screen.row : null}
                        canChange={canChange}
                        editor={editorAddress(data, row.id)}
                        versions={menuAddress(data.versions, row.id)}
                        suggestions={menuAddress(data.suggestions, row.id)}
                        ai={data.ai}
                        sending={screen.sending}
                        actions={actions}
                    />
                ))}
            </ul>
        )),
    };
    return (
        <div class="mega-menu-menus__card">
            <CardFrame icon="menu_open" title={t('menus.card.title')} subtitle={drawn(subtitles(translator), state)}>
                {drawn(bodies, state)}
            </CardFrame>
        </div>
    );
}
