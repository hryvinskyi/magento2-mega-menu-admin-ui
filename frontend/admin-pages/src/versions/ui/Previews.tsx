/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useId, useMemo, useState } from 'preact/hooks';
import { Fragment } from 'preact';
import { Button, Drawer, Icon, Panel, useKit, usePage, type Translator } from '@hryvinskyi/admin-ui';
import { figures } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { ComparedMenu } from '../../shared/ComparedMenu.tsx';
import { firstSubmenu } from '../../shared/domain/submenu.ts';
import { ChangeList } from '../../shared/ScheduleDrawer.tsx';
import type { ChangeRow } from '../../shared/changes-in-words.ts';
import { dayWords } from '../../shared/day-words.ts';
import type { Facts } from '../adapters/document.ts';
import type { Requests } from '../adapters/requests.ts';
import { dayNote } from '../domain/day.ts';
import { localDay, type Version } from '../domain/timeline.ts';
import { nameOf, upcoming } from './wording.ts';

function useRead<K, T>(read: (key: K, signal: AbortSignal) => Promise<T>, key: K, data: Facts) {
    const [answer, set] = useState<{ key: K; result: T } | { key: K; failed: true }>();
    const [attempt, retry] = useState(0);
    useEffect(() => {
        const request = new AbortController();
        read(key, request.signal).then(result => {
            if (!request.signal.aborted) set({ key, result });
        }, () => {
            if (!request.signal.aborted) set({ key, failed: true });
        });
        return () => request.abort();
    }, [key, read, attempt, data]);
    const current = answer?.key === key ? answer : undefined;
    const again = () => {
        set(undefined);
        retry(n => n + 1);
    };
    const { t } = usePage().translator;
    const status = !current ? <span role="status">{t('versions.loading')}</span> : 'failed' in current &&
        <div role="alert">{t('versions.previewFailed')} <Button variant="link" onClick={again}>{t('versions.retry')}</Button></div>;
    return { status, again, result: current && 'result' in current ? current.result : undefined };
}

/** The hours a part of the day takes; nothing for one that is the whole of it. */
function hours({ from, until }: { from: string | null; until: string | null }, t: Translator['t']) {
    if (from !== null) return until === null ? t('versions.dayFrom', from) : t('versions.dayBetween', from, until);
    return until === null ? '' : t('versions.dayUntil', until);
}

export function DayPanel({ data, client }: { data: Facts; client: Requests }) {
    const { t } = usePage().translator;
    const { locale } = useKit();
    const id = useId();
    const [day, choose] = useState(() => {
        const { live, change } = upcoming(data);
        return live?.kind !== 'campaign' && change ? localDay(change.at.at, data.zone) : data.today;
    });
    const { status, result } = useRead(client.day, day, data);
    return <Panel title={t('versions.chooseDay')} icon="event">
        <div class="hui-field"><label class="hui-field__label" for={id}>{t('versions.day')}</label>
            <input id={id} type="date" class="hui-input hui-input--full" value={day}
                onChange={event => {
                    const value = event.currentTarget.value;
                    if (/^\d{4}-\d\d-\d\d$/.test(value)) choose(value);
                    else event.currentTarget.value = day;
                }} />
        </div>
        <div class="mm-day" aria-live="polite">
            {status}
            {result && <>
                <small>{t('versions.visitors', dayWords(locale, data.today, true)(day))}</small>
                {result.map(span => <Fragment key={span.from}>
                    {hours(span, t) && <small>{hours(span, t)}</small>}
                    <strong>{span.version ? nameOf(span.version, t)
                        : t(span.kept ? 'versions.noVersion' : 'versions.noneKept')}</strong>
                    <span>{span.bar.map(item => item.title + (item.badge ? ' (' + item.badge + ')' : '')).join(' · ')}</span>
                </Fragment>)}
                <small>{t('versions.' + dayNote(day, data.today, result))}</small>
            </>}
        </div>
    </Panel>;
}

export function Explainer() {
    const { t } = usePage().translator;
    return <Panel title={t('versions.how')} icon="info">
        {['one', 'changes', 'ends', 'later'].map(key => <div key={key} class="mm-explanation">
            <strong>{t('versions.' + key)}</strong>{t('versions.' + key + 'Text')}
        </div>)}
    </Panel>;
}

interface PreviewProps {
    label: string;
    src: string;
    version: number;
    data: Facts;
    reload: () => void;
}

/** A version as a visitor sees it, with its first submenu open and nothing to press; one that has none shows its bar. */
function Preview({ label, src, version, data, reload }: PreviewProps) {
    const { t } = usePage().translator;
    const first = firstSubmenu(data, data.sides.get(version)?.tree.parts ?? [])?.id ?? null;
    const tell = useMemo(() => figures(first, []), [first]);
    return <ComparedMenu label={label} src={src} tell={tell} reload={reload} words={{
        busy: t('versions.loading'), failed: t('versions.previewFailed'), retry: t('versions.retry'),
    }} />;
}

interface CompareProps {
    version: Version;
    data: Facts;
    client: Requests;
    changes: readonly ChangeRow[];
    href: string | null;
    close: () => void;
    returnFocusId: string;
}

export function Compare({ version, data, client, changes, href, close, returnFocusId }: CompareProps) {
    const { t, tn } = usePage().translator;
    const { status, result, again } = useRead(client.compare, version.id, data);
    const name = version.kind === 'campaign' ? version.name : t('versions.theDraft');
    // A campaign of a menu never published lies over the draft, which is the version it is compared with.
    const base = data.liveVersion ?? version.comparedWith;
    const dates = version.startsAt && version.endsAt
        ? t('versions.datesRange', version.startsAt.day, version.endsAt.day) : t('versions.unpublished');
    return <div class="mm-compare">
        <Drawer title={t('versions.beside', name)} onClose={close} returnFocusId={returnFocusId}
            aside={<small>{data.menu.name} · {dates}</small>} actions={<span class="hui-actions">
                <Button variant="quiet" onClick={close}>{t('versions.close')}</Button>
                {href && <a class="hui-button hui-button--primary hui-button--anchor" href={href}>
                    {t('versions.inEditor')}<Icon name="arrow_forward" size={18} />
                </a>}
            </span>}>
            <div class="hui-field">
                <span class="hui-field__label">{tn('versions.differences', changes.length)}</span>
                <ChangeList rows={changes} empty={t('versions.same')} />
            </div>
            {status}
            {result === null && <span role="status">{t('versions.unavailable')}</span>}
            {result && base !== null && <>
                <Preview label={t(data.liveVersion === null ? 'versions.regular' : 'versions.liveMenu')} src={result.regular} version={base} data={data}
                    reload={again} />
                <Preview label={name} src={result.selected} version={version.id} data={data} reload={again} />
            </>}
        </Drawer>
    </div>;
}
