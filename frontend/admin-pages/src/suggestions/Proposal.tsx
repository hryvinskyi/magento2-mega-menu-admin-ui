/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { Badge, Button, Icon, usePage } from '@hryvinskyi/admin-ui';
import { useId, useLayoutEffect, useRef } from 'preact/hooks';
import { validTitle, type Action, type Change, type Item, type Review, type Scope } from './domain/review.ts';
import { inWords } from './bar-words.ts';
import { Comparison } from './Comparison.tsx';
import type { BarRoom } from './domain/bar-room.ts';
import type { Client } from './requests.ts';
import type { Controls } from './use-review.ts';

const icons: Record<Action, string> = {
    add: 'add_link', move: 'move_down', regroup: 'view_column', starter: 'menu_open',
    title: 'short_text', translation: 'translate',
};
const changes: Record<Change, string> = { add: 'add_circle', edit: 'edit', info: 'info', remove: 'remove_circle' };

interface Props {
    item: Item;
    menu: string;
    store: string;
    review: Review;
    scope: Scope;
    respond: boolean;
    maySave: boolean;
    controls: Controls;
    client: Client;
    /** What it does for the room in a bar; null when nothing is known or to be said of it. */
    room: BarRoom | null;
    /** The name of the store view that bar is in. */
    roomIn: string;
}

/** One suggestion: where it comes from, what it would change, and the answers to it. */
export function Proposal({ item, menu, store, respond, maySave, controls, scope, client, review, room, roomIn }: Props) {
    const { translator } = usePage();
    const { t } = translator;
    const { reason, note } = room ? inWords(item, room, roomIn, translator) : item;
    const { action, current, proposed, id, labels } = item;
    const edit = maySave && controls.edit?.id === id ? controls.edit : null;
    const expanded = controls.preview === id;
    const disabled = controls.locked;
    const accept = t(action === 'regroup' ? 'suggest.separate' : 'suggest.accept');
    const input = useRef<HTMLInputElement>(null);
    const row = useRef<HTMLElement>(null);
    const editId = useId();
    const previous = useRef(false);
    const editing = edit !== null;
    useLayoutEffect(() => {
        if (editing) input.current?.focus();
        else if (previous.current) row.current?.querySelector<HTMLButtonElement>('button[id]')?.focus();
        previous.current = editing;
    }, [editing]);
    const submit = () => {
        if (!controls.locked && edit && validTitle(edit.text)) controls.accept([item], menu, store, edit.text);
    };
    return <article class="mms-row" data-mm-row={id} ref={row}>
        <span class="mms-tile"><Icon name={icons[action]} size={20} /></span>
        <div class="mms-content">
            <div class="mms-heading">
                <div><strong>{item.title}</strong>
                    <Badge variant={item.ai ? 'source' : 'neutral'}><Icon name={item.ai ? 'auto_awesome' : 'query_stats'} filled={item.ai} size={14} />
                        {t(item.ai ? 'suggest.ai' : 'suggest.shop')}</Badge>
                    {item.kind !== 'structure' && <Badge>{store}</Badge>}
                </div>
                <span>{reason}</span>
            </div>
            {item.kind === 'structure' ? item.steps.length > 0 && <div class="mms-steps">
                {item.steps.map((step, index) => <span key={index} data-step={step.icon}>
                    <Icon name={changes[step.icon]} size={18} /><span>{step.text}</span></span>)}
            </div> : <div class="mms-pair">
                <span><small>{labels.current}</small><span>{current}</span></span>
                <Icon name="arrow_forward" size={18} />
                <span><small>{labels.proposed}</small>
                    {edit ? <input class="hui-input hui-input--full" ref={input} value={edit.text}
                        aria-label={t('suggest.input', current)} aria-invalid={!validTitle(edit.text)}
                        disabled={controls.busy} onInput={e => controls.change({ id, text: e.currentTarget.value })}
                        onKeyDown={e => {
                            if (e.key === 'Escape') controls.change(null);
                            if (e.key === 'Enter' && !e.isComposing) submit();
                        }} /> : <strong>{proposed}</strong>}
                </span>
            </div>}
            {edit && edit.text.trim() !== '' && !validTitle(edit.text) && <small role="alert">{t('suggest.invalid')}</small>}
            {expanded && <Comparison client={client} scope={scope} id={id} review={review} conflict={controls.conflict} />}
            <div class="mms-footer">
                <small>{note}</small>
                <div class="hui-actions">
                    {edit ? <>
                        <Button variant="quiet" disabled={controls.busy} onClick={() => controls.change(null)}>
                            {t('suggest.cancel')}</Button>
                        <Button variant="primary" iconEnd="check" disabled={controls.locked || !validTitle(edit.text)}
                            onClick={submit}>{t('suggest.edited')}</Button>
                    </> : <>
                        {respond && <Button variant="link" disabled={disabled}
                            onClick={() => controls.reject(item)}>{t('suggest.reject')}</Button>}
                        {(action === 'regroup' || action === 'starter') &&
                            <Button variant="quiet" icon="visibility" expanded={expanded} disabled={disabled}
                                onClick={() => controls.compare(expanded ? null : id)}>
                                {t(expanded ? 'suggest.hide' : 'suggest.preview')}</Button>}
                        {maySave && item.kind !== 'structure' &&
                            <Button variant="quiet" icon="edit" id={editId} disabled={disabled || controls.edit !== null} onClick={() => {
                                controls.compare(null);
                                controls.change({ id, text: proposed });
                            }}>{t('suggest.edit')}</Button>}
                        {maySave && <Button variant="primary" iconEnd="check" disabled={disabled}
                            label={t('suggest.acceptName', accept, item.title)}
                            onClick={() => controls.accept([item], menu, store)}>{accept}</Button>}
                    </>}
                </div>
            </div>
        </div>
    </article>;
}
