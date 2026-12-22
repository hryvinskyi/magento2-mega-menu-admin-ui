/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { Badge, Button, Icon, Notice, usePage, worded } from '@hryvinskyi/admin-ui';
import type { Catalogue, CatalogueCategory } from '../domain/catalogue-rows.ts';
import { becomesLinks, hiddenInGroup, LEFT_OUT_BY_HAND, overrideField } from '../domain/category-group.ts';
import { withTitle } from '../domain/field-values.ts';
import { groupItems, groupLinks, inspectedGroup, type InspectedCategory } from '../domain/group-inspection.ts';
import { fieldOf } from '../domain/kind-descriptions.ts';
import { editableTitleKey } from '../domain/part-title.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import { locate } from '../domain/tree.ts';
import { leftOutSentence } from './group-sentences.ts';
import type { PartFormProps } from './PartForm.tsx';
import { useTitleView } from './title-view.ts';
import { useGroupSight } from './use-category-group.ts';

interface Props extends PartFormProps {
    catalogue: Catalogue;
    root: StoredValue | undefined;
    category: CatalogueCategory | undefined;
}

function GroupRow({ entry, view, limit, change, toggle }: {
    entry: InspectedCategory;
    view: string;
    limit: number | undefined;
    change: ((field: string, value: StoredValue) => void) | null;
    toggle: (hidden: boolean) => void;
}): JSX.Element {
    const { translator } = usePage();
    const { t, tn } = translator;
    const { category, title, own, reason } = entry;
    const [draft, setDraft] = useState<string | null>(null);
    const [badging, setBadging] = useState(false);
    const row = useRef<HTMLLIElement>(null);
    const editing = draft !== null;
    useLayoutEffect(() => {
        if (editing) {
            row.current?.querySelector<HTMLInputElement>(badging ? '[data-badge]' : 'input')?.focus();
        }
    }, [editing, badging]);
    const badge = own?.['badge'];
    const hidden = reason === LEFT_OUT_BY_HAND;
    const close = () => {
        setDraft(null);
        setBadging(false);
    };
    const keep = () => {
        const name = draft?.trim() || category.name;
        if (draft !== null && name !== title) {
            change?.('t', withTitle(own?.['t'], view, name === category.name ? '' : name));
        }
    };
    const commit = () => {
        keep();
        close();
    };
    /** A key ends the editing: the focus goes back to the control that began it before the field is gone. */
    const byKey = (end: () => void) => {
        row.current?.querySelector<HTMLButtonElement>('button[data-keep]')?.focus();
        end();
    };
    // Focus that goes nowhere is no sign that the person left the row: a browser says so of a button that is pressed
    // or replaced by a field, too.
    const left = ({ currentTarget, relatedTarget }: JSX.TargetedFocusEvent<HTMLLIElement>) => {
        if (relatedTarget === null) {
            keep();
        } else if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) {
            commit();
        }
    };

    return (
        <li ref={row} class="mega-menu-list__item" data-left-out={reason ? 'true' : undefined} data-hidden={hidden || undefined}
            onFocusOut={draft === null ? undefined : left}>
            <div class="mega-menu-list__main">
                {draft === null ? <>
                    <span class="mega-menu-list__title">{title}</span>
                    {badge && <Badge>{String(badge)}</Badge>}
                </> : <>
                    <input class="hui-input" aria-label={t('editor.block.edit', category.name)} value={draft}
                        onInput={(event) => setDraft(event.currentTarget.value)}
                        onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                                byKey(commit);
                            }
                            if (event.key === 'Escape') {
                                byKey(close);
                            }
                        }} />
                </>}
                {draft === null && <>
                    <small>{tn('editor.form.reference.products', category.products)}
                        {title !== category.name && ' · ' + t('editor.block.original', category.name)}
                    </small>
                    {reason && !hidden && <small>{worded(translator, leftOutSentence(reason))}</small>}
                </>}
                {draft !== null && (badge || badging ? (
                    <input data-badge class="hui-input" aria-label={t('editor.block.badge', category.name)} maxLength={limit}
                        placeholder={t('editor.block.badge', category.name)} value={String(badge ?? '')}
                        onInput={(event) => {
                            setBadging(true);
                            change?.('badge', event.currentTarget.value);
                        }} />
                ) : <Button variant="link" onClick={() => setBadging(true)}>{t('editor.block.addBadge')}</Button>)}
            </div>
            {change && <>
                <button type="button" data-keep={draft === null ? undefined : 'true'}
                    aria-label={draft === null ? t('editor.block.rename', category.name) : t('editor.block.keep')}
                    onMouseDown={(event) => draft !== null && event.preventDefault()}
                    onClick={() => draft === null ? setDraft(title) : commit()}>
                    <Icon name={draft === null ? 'edit' : 'check'} size={18} />
                </button>
                <button type="button" aria-label={t(hidden ? 'editor.block.show' : 'editor.block.omit', category.name)}
                    onClick={() => toggle(!hidden)}>
                    <Icon name={hidden ? 'visibility_off' : 'visibility'} size={18} />
                </button>
            </>}
        </li>
    );
}

export function GroupInspector(props: Props): JSX.Element {
    const { t } = usePage().translator;
    const { part, descriptions, parts = [], catalogue, category, onField, onEdit, kind } = props;
    const store = useTitleView();
    const view = store.code;
    const ports = props.root === part.values['root'] ? props.group ?? null : null;
    const sight = useGroupSight(part.id, ports);
    const reasons = new Map<number, string>();
    if (sight.kind === 'read') {
        for (const entry of sight.entries) {
            if (ports || entry.leftOut === 'notInMenus') {
                reasons.set(entry.categoryId, entry.leftOut);
            }
        }
    }
    const { entries, included } = inspectedGroup(descriptions, parts, part, catalogue, props.root, view, reasons);
    const block = becomesLinks(descriptions, parts, part.id);
    const bar = locate(parts, part.id)?.parentId === null;
    const limit = fieldOf(kind, 'ov')?.fields.find((one) => one.name === 'badge')?.maxLength ?? undefined;
    const write = (value: StoredValue) => onField?.({ partId: part.id, field: 'ov', value });
    const leftOut = entries.filter(({ reason }) => reason !== '' && reason !== LEFT_OUT_BY_HAND).length;

    return <>
        <div class="mega-menu-form__section mega-menu-group">
            <h4 class="mega-menu-form__heading">{t('editor.block.now')} <Badge>{t('editor.block.follows')}</Badge></h4>
            {ports && sight.kind === 'failed' && <p role="status">{t('editor.group.failed')}</p>}
            {entries.length === 0 ? (
                <div class="mega-menu-form__blocks">
                    <span>{t(part.values['rest'] ? 'editor.block.emptyRest' : 'editor.block.empty')}</span>
                </div>
            ) : (
                <div class="hui-field">
                    <ul class="mega-menu-list mega-menu-block-list" aria-label={t('editor.block.now')}>
                        {entries.map((entry) => (
                            <GroupRow key={view + ':' + entry.category.id} view={editableTitleKey(store, entry.own?.['t'])}
                                entry={entry} limit={limit}
                                toggle={(hide) => write(hiddenInGroup(part, entry.category.id, hide))}
                                change={onField && ((field, value) => write(overrideField(part, entry.category.id, field, value)))} />
                        ))}
                    </ul>
                    {leftOut > 0 && <span class="mega-menu-group__summary">{t('editor.group.leftOutSummary', leftOut)}</span>}
                    <span class="hui-field__help">{category ? t('editor.block.added', category.name) : t('editor.block.addedTop')}</span>
                </div>
            )}
        </div>
        {onEdit && included.length > 0 && (
            <div class="mega-menu-form__section">
                <Button variant="tertiary" icon="call_split" disabled={!!ports && sight.kind === 'reading'}
                    onClick={() => onEdit(block
                        ? { kind: 'replace', partId: part.id, part: groupLinks(part, included) }
                        : { kind: 'expand', partId: part.id, items: groupItems(part, catalogue, included) })}>
                    {t(block ? 'editor.group.convert.open' : 'editor.block.turn')}
                </Button>
                <Notice tone="info" muted>{t(block ? 'editor.block.ownLinks' : 'editor.block.ownItems')}
                    {bar && ' ' + t('editor.block.remain')}</Notice>
            </div>
        )}
    </>;
}
