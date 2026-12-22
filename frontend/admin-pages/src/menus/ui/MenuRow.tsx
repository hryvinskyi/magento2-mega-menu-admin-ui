/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One menu of the list, as the document gives it: the glyph of where it is placed, its name, its identifier, where it
 * stands, how many changes its draft holds that are not published and what its checks found (none drawn when there are
 * none), where it is placed with its store views and their themes, its bar as visitors read it — its titles in one
 * line, cut short with an ellipsis where the row is too narrow —, a draft AI Models was asked for, and its lines of
 * facts.
 *
 * For an admin who may change menus the row ends in its menu of actions — Duplicate, Rename, Export, Delete, each
 * offered when the document says this menu allows it — and the row is marked while something happens in it. Renaming
 * happens in the row, under it: the name, Rename (offered for a new name only) and Cancel; deleting asks there first,
 * with what deleting this menu does. Escape leaves a rename and a question, and the focus goes back to the row's menu.
 *
 * The row opens its menu in the editor, for an admin who may only read as much as for one who may change: its name is
 * the link, and the stylesheet stretches it over everything the row says, so a press beside the name is a press on the
 * link, and a new tab opens the way the browser opens any link. The row's actions stand beside that ground, and a
 * control within it lies on top. With no editor to open the row is plain text.
 */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { Badge, Button, Icon, LinkButton, MenuButton, Notice, TextInput, usePage, type MenuAction } from '@hryvinskyi/admin-ui';
import { isPublished, type MenuRow as Row, type MenuStatus, type PlaceCode, type ProposalState, type StoreHeader } from '../domain/model.ts';
import { deleteQuestion, renameCheck, type RowFocus } from '../domain/row-actions.ts';
import { deleteLine, nameFaultLine } from './menu-sentences.ts';
import { FieldFault, faultId } from './FieldFault.tsx';
import { barLine, checksLine, factLines, whereLine } from './row-lines.ts';
import type { MenusPageActions } from './use-menus-page.ts';

const PLACE_ICONS = { header: 'menu_open', manual: 'widgets' } as const satisfies Readonly<Record<PlaceCode, string>>;

const BADGES = {
    draft: { variant: 'off', label: 'menus.row.draft' },
    scheduled: { variant: 'warn', label: 'menus.row.scheduled' },
    live: { variant: 'on', label: 'menus.row.live' },
    notShown: { variant: 'off', label: 'menus.row.notShown' },
} satisfies Record<MenuStatus, { variant: 'on' | 'off' | 'warn'; label: string }>;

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
                        {isPublished(row) ? (
                            <Button variant="tertiary" icon="download" onClick={() => actions.exportMenu(row)}>
                                {t('menus.row.export')}
                            </Button>
                        ) : null}
                        <Button variant="tertiary" busy={sending} onClick={() => actions.confirmDelete(row)}>{t('menus.delete.confirm')}</Button>
                        <Button variant="link" onClick={leave}>{t('menus.delete.keep')}</Button>
                    </span>
                </span>
            </Notice>
        </div>
    );
}

interface ProposalProps extends PartProps {
    /** Where the menu's drafts wait; null when the admin may not open them. */
    readonly suggestions: string | null;
    /** Whether the admin may ask AI Models for a draft. */
    readonly ai: boolean;
}

/** What the row says of the first draft AI Models was asked for; while it is on its way, the bar's line says so. */
const PROPOSALS: { readonly [S in ProposalState]: (view: ProposalProps, t: (key: string) => string) => JSX.Element | null } = {
    none: () => null,
    asked: () => null,
    ready: ({ suggestions }, t) => (
        <span class="mega-menu-menus__proposal">
            {t('menus.row.proposal.ready')}
            {suggestions === null ? null : <LinkButton variant="link" href={suggestions}>{t('menus.result.review')}</LinkButton>}
        </span>
    ),
    failed: ({ row, ai, sending, actions }, t) => (
        <span class="mega-menu-menus__proposal">
            {t('menus.row.proposal.failed')}
            {ai ? <Button variant="link" busy={sending} onClick={() => actions.askAgain(row)}>{t('menus.row.proposal.retry')}</Button> : null}
        </span>
    ),
};

/**
 * What the checks of the draft found, with a hint when a bar's width among it is an estimate, or that they could not
 * run; nothing when there is nothing to look at.
 */
function Checks({ row, estimated }: Pick<MenuRowProps, 'row' | 'estimated'>): JSX.Element | null {
    const { translator } = usePage();
    if (row.checks === null) {
        return <Badge>{translator.t('menus.row.unchecked')}</Badge>;
    }
    return row.checks.count === 0 ? null : (
        <Badge title={estimated ? translator.t('bar.estimated') : undefined}>
            <Icon name="warning" size={14} filled />{checksLine(row.checks, translator)}
        </Badge>
    );
}

export interface MenuRowProps {
    readonly row: Row;
    /** Whether the row counts a bar as too wide that was measured without its font. */
    readonly estimated: boolean;
    /** Every store view with the menu its header shows: what a delete puts back is read from it. */
    readonly headers: readonly StoreHeader[];
    /** What happens in this row; null when nothing does. */
    readonly focus: RowFocus | null;
    /** Whether the admin may change menus: the row's menu is offered. */
    readonly canChange: boolean;
    /** Where the row's menu is edited; null while the page has no editor to open. */
    readonly editor: string | null;
    readonly versions: string | null;
    readonly suggestions: string | null;
    readonly ai: boolean;
    readonly sending: boolean;
    readonly actions: MenusPageActions;
}

export function MenuRow(props: MenuRowProps): JSX.Element {
    const { row, estimated, headers, focus, canChange, editor, versions, suggestions, ai, sending, actions } = props;
    const { translator } = usePage();
    const { t, tn } = translator;
    const badge = BADGES[row.status];
    const writes: readonly MenuAction[] = canChange
        ? ENTRIES.filter((entry) => entry.offered(row)).map((entry) => ({
            key: entry.key,
            label: t(entry.label),
            icon: entry.icon,
            tone: entry.tone,
            onSelect: () => entry.choose(actions, row),
        }))
        : [];
    const entries: readonly MenuAction[] = versions === null ? writes : [
        { key: 'versions', label: t('menus.row.versions'), icon: 'history', onSelect: () => actions.openVersions(versions) },
        ...writes,
    ];
    return (
        <li class="mega-menu-menus__item" data-active={focus === null ? undefined : 'true'}>
            <div class="mega-menu-menus__row">
                <span class="mega-menu-menus__lead" data-openable={editor === null ? undefined : 'true'}>
                    <span class="mega-menu-menus__tile"><Icon name={PLACE_ICONS[row.place.code]} size={20} /></span>
                    <span class="mega-menu-menus__words">
                        <span class="mega-menu-menus__title">
                            {editor === null
                                ? <span class="mega-menu-menus__name">{row.name}</span>
                                : <a class="mega-menu-menus__name mega-menu-menus__link" href={editor}>{row.name}</a>}
                            <Badge variant="code">{row.code}</Badge>
                            <Badge variant={badge.variant}>{t(badge.label)}</Badge>
                            {row.changes === 0 ? null : <Badge variant="warn" dot={false}>{tn('menus.row.changes', row.changes)}</Badge>}
                            <Checks row={row} estimated={estimated} />
                        </span>
                        <span class="mega-menu-menus__where">{whereLine(row, translator)}</span>
                        <span class="mega-menu-menus__bar">
                            {row.proposal === 'asked' ? t('menus.row.proposal.asked') : barLine(row, translator)}
                        </span>
                        {PROPOSALS[row.proposal]({ row, sending, actions, suggestions, ai }, t)}
                        {factLines(row, translator).map((line) => <span key={line} class="mega-menu-menus__meta">{line}</span>)}
                    </span>
                </span>
                <span class="mega-menu-menus__actions">
                    {editor === null ? null : (
                        <LinkButton variant="tertiary" href={editor}><Icon name="edit" size={16} />{t('menus.row.edit')}</LinkButton>
                    )}
                    {entries.length === 0 ? null : (
                        <MenuButton
                            id={moreId(row)}
                            label={t('menus.row.more', row.name)}
                            menuLabel={row.name}
                            actions={entries}
                            open={focus !== null && focus.mode === 'menu'}
                            onOpenChange={(open) => actions.toggleMenu(open ? row.id : null)}
                        />
                    )}
                </span>
            </div>
            {focus !== null && focus.mode === 'renaming' ? <Rename row={row} focus={focus} sending={sending} actions={actions} /> : null}
            {focus !== null && focus.mode === 'confirming' ? <Question row={row} headers={headers} sending={sending} actions={actions} /> : null}
        </li>
    );
}
