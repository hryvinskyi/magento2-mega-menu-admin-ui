/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One menu of the list, as the document gives it: the glyph of where it is placed, its name, its identifier, "Live"
 * or "Draft", how many changes its draft holds that are not published (none drawn when there are none), where it is
 * placed with its store views and their themes, its bar as visitors read it — its titles in one line, cut short with an
 * ellipsis where the row is too narrow — and its line of facts.
 *
 * For an admin who may change menus the row ends in its menu of actions — Duplicate, Rename, Export, Delete, each
 * offered when the document says this menu allows it — and the row is marked while something happens in it. Renaming
 * happens in the row, under it: the name, Rename (offered for a new name only) and Cancel; deleting asks there first,
 * with what deleting this menu does. Escape leaves a rename and a question, and the focus goes back to the row's menu.
 *
 * The row opens its menu in the editor, for an admin who may only read as much as for one who may change: its name is
 * the link, and pressing anywhere else on the row goes to the same address. A press on a control of the row — a link,
 * a button, an open menu — is that control's own and opens nothing more. With no editor to open the row is plain text.
 */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Badge, Button, Icon, MenuButton, Notice, TextInput, usePage, type MenuAction } from '@hryvinskyi/admin-ui';
import type { MenuRow as Row, PlaceCode, StoreHeader } from '../domain/model.ts';
import { deleteQuestion, renameCheck, type RowFocus } from '../domain/row-actions.ts';
import { deleteLine, nameFaultLine } from './menu-sentences.ts';
import { FieldFault, faultId } from './FieldFault.tsx';
import { barLine, metaLine, whereLine } from './row-lines.ts';
import type { MenusPageActions } from './use-menus-page.ts';

/** What inside a row answers a press by itself, so the row does not open the editor on top of it. */
const CONTROLS = 'a, button, input, select, textarea, [role="menu"]';

const isControl = (target: EventTarget | null): boolean => target instanceof Element && target.closest(CONTROLS) !== null;

const PLACE_ICONS = { header: 'menu_open', manual: 'widgets' } as const satisfies Readonly<Record<PlaceCode, string>>;

/**
 * The entries of a row's menu, in the order offered; each is offered when the menu allows what it does. An export
 * changes nothing in the menu, so it is offered with the row's menu itself.
 */
const ENTRIES: readonly {
    readonly key: string;
    readonly label: string;
    readonly icon: string;
    readonly tone: 'neutral' | 'danger';
    readonly offered: (row: Row) => boolean;
    readonly choose: (actions: MenusPageActions, row: Row) => void;
}[] = [
    {
        key: 'duplicate',
        label: 'menus.row.duplicate',
        icon: 'content_copy',
        tone: 'neutral',
        offered: (row) => row.may.duplicate,
        choose: (actions, row) => actions.duplicate(row),
    },
    {
        key: 'rename',
        label: 'menus.row.rename',
        icon: 'edit',
        tone: 'neutral',
        offered: (row) => row.may.rename,
        choose: (actions, row) => actions.startRename(row.id),
    },
    {
        key: 'export',
        label: 'menus.row.export',
        icon: 'download',
        tone: 'neutral',
        offered: () => true,
        choose: (actions, row) => actions.exportMenu(row),
    },
    {
        key: 'delete',
        label: 'menus.row.delete',
        icon: 'delete',
        tone: 'danger',
        offered: (row) => row.may.delete,
        choose: (actions, row) => actions.askDelete(row.id),
    },
];

/** The id of a row's menu button, where the focus returns after a rename or a question. */
const moreId = (row: Row): string => `mega-menu-menus-more-${row.id}`;

const focusMore = (row: Row): void => document.getElementById(moreId(row))?.focus();

/** Escape in a rename or a question leaves it, with the focus back on the row's menu. */
function leaveOnEscape(row: Row, actions: MenusPageActions): (event: KeyboardEvent) => void {
    return (event) => {
        if (event.key === 'Escape') {
            event.preventDefault();
            actions.leaveRow();
            queueMicrotask(() => focusMore(row));
        }
    };
}

interface PartProps {
    readonly row: Row;
    readonly sending: boolean;
    readonly actions: MenusPageActions;
}

function Rename({ row, focus, sending, actions }: PartProps & { readonly focus: Extract<RowFocus, { mode: 'renaming' }> }): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    const input = `mega-menu-menus-rename-${row.id}`;
    const root = useRef<HTMLFormElement>(null);
    useEffect(() => {
        root.current?.querySelector<HTMLInputElement>(`#${input}`)?.focus();
    }, [input]);
    const leave = (): void => {
        actions.leaveRow();
        queueMicrotask(() => focusMore(row));
    };
    return (
        <form
            ref={root}
            class="mega-menu-menus__inline mega-menu-menus__rename"
            onKeyDown={leaveOnEscape(row, actions)}
            onSubmit={(event) => {
                event.preventDefault();
                actions.saveRename();
            }}
        >
            <div class="hui-field mega-menu-menus__rename-field">
                <label class="hui-field__label" for={input}>{t('menus.rename.name')}</label>
                <TextInput
                    id={input}
                    value={focus.name}
                    onInput={actions.typeRename}
                    invalid={focus.fault !== null}
                    describedBy={focus.fault === null ? undefined : faultId(input)}
                    width="full"
                />
                {focus.fault === null ? null : <FieldFault controlId={input}>{nameFaultLine(focus.fault, translator)}</FieldFault>}
            </div>
            <span class="hui-actions">
                <Button variant="secondary" busy={sending} disabled={renameCheck(row, focus.name).code !== 'send'} onClick={actions.saveRename}>
                    {t('menus.rename.save')}
                </Button>
                <Button variant="link" onClick={leave}>{t('menus.rename.cancel')}</Button>
            </span>
        </form>
    );
}

function Question({ row, headers, sending, actions }: PartProps & { readonly headers: readonly StoreHeader[] }): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    const keep = useRef<HTMLSpanElement>(null);
    useEffect(() => {
        keep.current?.querySelector<HTMLButtonElement>('button:last-child')?.focus();
    }, []);
    const leave = (): void => {
        actions.leaveRow();
        queueMicrotask(() => focusMore(row));
    };
    return (
        <div class="mega-menu-menus__inline" onKeyDown={leaveOnEscape(row, actions)}>
            <Notice tone="warning">
                <span class="mega-menu-menus__question">
                    <span class="mega-menu-menus__question-text">{deleteLine(deleteQuestion(row, headers), translator)}</span>
                    <span ref={keep} class="hui-actions">
                        <Button variant="tertiary" busy={sending} onClick={() => actions.confirmDelete(row)}>{t('menus.delete.confirm')}</Button>
                        <Button variant="link" onClick={leave}>{t('menus.delete.keep')}</Button>
                    </span>
                </span>
            </Notice>
        </div>
    );
}

export interface MenuRowProps {
    readonly row: Row;
    /** Every store view with the menu its header shows: what a delete puts back is read from it. */
    readonly headers: readonly StoreHeader[];
    /** What happens in this row; null when nothing does. */
    readonly focus: RowFocus | null;
    /** Whether the admin may change menus: the row's menu is offered. */
    readonly canChange: boolean;
    /** Where the row's menu is edited; null while the page has no editor to open. */
    readonly editor: string | null;
    readonly sending: boolean;
    readonly actions: MenusPageActions;
}

export function MenuRow({ row, headers, focus, canChange, editor, sending, actions }: MenuRowProps): JSX.Element {
    const { translator } = usePage();
    const { t, tn } = translator;
    const entries: readonly MenuAction[] = canChange
        ? ENTRIES.filter((entry) => entry.offered(row)).map((entry) => ({
            key: entry.key,
            label: t(entry.label),
            icon: entry.icon,
            tone: entry.tone,
            onSelect: () => entry.choose(actions, row),
        }))
        : [];
    return (
        <li class="mega-menu-menus__item" data-active={focus === null ? undefined : 'true'}>
            <div
                class="mega-menu-menus__row"
                data-openable={editor === null ? undefined : 'true'}
                onClick={(event) => {
                    if (!isControl(event.target)) {
                        actions.openEditor(row);
                    }
                }}
            >
                <span class="mega-menu-menus__tile"><Icon name={PLACE_ICONS[row.place.code]} size={20} /></span>
                <span class="mega-menu-menus__words">
                    <span class="mega-menu-menus__title">
                        {editor === null
                            ? <span class="mega-menu-menus__name">{row.name}</span>
                            : <a class="mega-menu-menus__name mega-menu-menus__link" href={editor}>{row.name}</a>}
                        <Badge variant="code">{row.code}</Badge>
                        <Badge variant={row.live ? 'on' : 'off'}>{t(row.live ? 'menus.row.live' : 'menus.row.draft')}</Badge>
                        {row.changes === 0 ? null : <Badge variant="warn">{tn('menus.row.changes', row.changes)}</Badge>}
                    </span>
                    <span class="mega-menu-menus__where">{whereLine(row, translator)}</span>
                    <span class="mega-menu-menus__bar">{barLine(row, translator)}</span>
                    <span class="mega-menu-menus__meta">{metaLine(row, translator)}</span>
                </span>
                {entries.length === 0 ? null : (
                    <span class="mega-menu-menus__actions">
                        <MenuButton
                            id={moreId(row)}
                            label={t('menus.row.more', row.name)}
                            menuLabel={row.name}
                            actions={entries}
                            open={focus !== null && focus.mode === 'menu'}
                            onOpenChange={(open) => actions.toggleMenu(open ? row.id : null)}
                        />
                    </span>
                )}
            </div>
            {focus !== null && focus.mode === 'renaming' ? <Rename row={row} focus={focus} sending={sending} actions={actions} /> : null}
            {focus !== null && focus.mode === 'confirming' ? <Question row={row} headers={headers} sending={sending} actions={actions} /> : null}
        </li>
    );
}
