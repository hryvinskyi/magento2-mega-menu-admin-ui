/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { ComponentChildren, JSX } from 'preact';
import { useId, useState } from 'preact/hooks';
import { Button, Drawer, FieldRow, Icon, Notice, RadioCards, useKit, usePage } from '@hryvinskyi/admin-ui';
import type { MenuVersion, WordedMoment } from './domain/menu-versions.ts';
import { firstPublish, headersChange, servedNames, type HeaderTakeover, type Reach } from './domain/publication.ts';
import type { Tree } from './domain/tree.ts';
import type { ChangeRow } from './changes-in-words.ts';
import { dayWords } from './day-words.ts';
import {
    campaignError, campaignsAhead, datesOf, meeting, publishError, runButton, shopTime, tomorrow, type Dates,
} from './scheduling.ts';

/** The most characters the server keeps of what was changed and why. */
const NOTE_LENGTH = 200;

interface Common {
    /** The menu's name and where it is shown. */
    readonly menu: string;
    readonly reach: Reach;
    readonly changes: readonly ChangeRow[];
    readonly versions: readonly MenuVersion[];
    readonly zone: string;
    readonly now: WordedMoment;
    readonly onClose: () => void;
    readonly returnFocusId?: string;
    readonly busy?: boolean;
    readonly failure?: string | null;
    /** What the checks of the version say. */
    readonly checks?: ComponentChildren;
}
export interface ScheduleProps extends Common {
    readonly campaign: MenuVersion;
    /** Whether the campaign waits for the regular menu it is laid over to be published. */
    readonly waits: boolean;
    /** The note is left out when the person did not touch it, which keeps the one the campaign has. */
    readonly onSchedule: (dates: Dates, note?: string) => void;
}
export interface PublicationProps extends Common {
    /** What a first publish makes live; null for a menu that has been published before. */
    readonly first: { readonly tree: Tree | undefined; readonly topCategories: number | null } | null;
    readonly headers: readonly HeaderTakeover[];
    readonly pending: WordedMoment | null;
    readonly disabled: boolean;
    readonly onPublish: (at: string | undefined, note: string) => void;
}
export interface FailedCheck {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly action?: { readonly label: string; readonly run: () => void } | undefined;
}

const symbols: Record<ChangeRow['kind'], string> = {
    added: 'add_circle', removed: 'remove_circle', moved: 'swap_vert', changed: 'edit',
};

export function ChangeList(props: { rows: readonly ChangeRow[]; empty: string }): JSX.Element {
    return <div class="mega-menu-diff">
        {props.rows.map((row, i) => <div key={i} class="mega-menu-diff__row" data-kind={row.kind}>
            <Icon name={symbols[row.kind]} size={18} />
            <span><strong>{row.title}</strong>{row.detail && <small>{row.detail}</small>}</span>
        </div>)}
        {!props.rows.length && <div class="mega-menu-diff__empty">{props.empty}</div>}
    </div>;
}

/** The checks that fail, opened from the sentence that counts them. */
export function FailedChecks({ says, checks, onLeave }: {
    says: string; checks: readonly FailedCheck[]; onLeave?: () => void;
}): JSX.Element {
    return <details>
        <summary><Notice tone="warning">{says}</Notice></summary>
        {checks.map(({ action, title, description, id }) =>
            <Notice key={id} tone="error" action={action && { label: action.label, onClick() {
                onLeave?.();
                requestAnimationFrame(() => action.run());
            } }}>
                <strong>{title}</strong> {description}
            </Notice>)}
    </details>;
}

/** The store views whose header a publish takes, each with the menu that loses it. */
function HeadersTaken({ headers, stores }: { headers: readonly HeaderTakeover[]; stores: Reach['stores'] }): JSX.Element {
    const { t } = usePage().translator;
    return <div class="hui-field">
        <span class="hui-field__label">{t('editor.publish.headers')}</span>
        <ul class="mega-menu-editor__takeovers">
            {headers.map(({ storeId, heldBy }) => {
                const store = servedNames(stores, [storeId]).join('');
                return <li key={storeId}>{heldBy === null ? t('editor.publish.header.takes', store)
                    : t('editor.publish.header.takesFrom', store, heldBy.name)}</li>;
            })}
        </ul>
    </div>;
}

function DateRow({ field, value, change }: {
    field: string; value: string; change: (at: string) => void;
}): JSX.Element {
    const { t } = usePage().translator;
    const [day, time] = value.split('T');
    return <>
        <label class="hui-field">
            <span class="hui-field__label">{t('schedule.' + field)}</span>
            <input class="hui-input hui-input--full" type="date" value={day}
                onInput={e => change(e.currentTarget.value + 'T' + time)} />
        </label>
        <label class="hui-field">
            <input class="hui-input hui-input--full" type="time" aria-label={t('schedule.time')} step="1800" value={time}
                onInput={e => change(day + 'T' + e.currentTarget.value)} />
        </label>
    </>;
}

function Frame(props: Common & {
    title: string; label: string; empty: string; error: string | null; when: string | null;
    run: () => void; disabled?: boolean; children: ComponentChildren; advice: ComponentChildren;
    note: string; onNote: (note: string) => void;
}): JSX.Element {
    const { t, list } = usePage().translator;
    const id = useId();
    const names = servedNames(props.reach.stores, props.reach.placement.storeIds);
    const { locale } = useKit();
    const button = runButton(props.when, dayWords(locale, shopTime(props.now.at, props.zone)));
    const error = props.error ? t('schedule.' + props.error, ...(
        props.error === 'over' || props.error === 'ahead' ? [props.now.date, props.now.time] : []
    )) : props.failure;
    return <div class="mega-menu-schedule">
        <Drawer title={props.title} aside={<span class="mega-menu-editor__drawer-text">
            {t('editor.publish.subtitle', props.menu, names.length ? list(names) : t('schedule.manual'))}
        </span>}
            onClose={props.onClose} returnFocusId={props.returnFocusId} actions={(
                <span class="mega-menu-editor__drawer-actions">
                    <Button variant="quiet" disabled={props.busy} onClick={props.onClose}>{t('editor.publish.cancel')}</Button>
                    <Button variant="primary" iconEnd={button.icon} busy={props.busy}
                        disabled={!!props.error || props.disabled || props.busy} onClick={props.run}>
                        {t(button.key, ...button.args)}
                    </Button>
                </span>
            )}>
            <div class="mega-menu-editor__publish">
                <div class="hui-field">
                    <span class="hui-field__label">{props.label}</span>
                    <ChangeList rows={props.changes} empty={props.empty} />
                </div>
                {props.children}
                {error && <span class="hui-field__error" role="alert">{error}</span>}
                {props.when !== null && <span class="hui-field__help">{t('schedule.zone', props.zone)}</span>}
                <FieldRow controlId={id} label={t('schedule.note')} help={t('schedule.noteHelp')} helpPlacement="below">
                    <input id={id} class="hui-input hui-input--full" maxLength={NOTE_LENGTH} value={props.note}
                        disabled={props.busy} aria-describedby={id + '-help'}
                        onInput={event => props.onNote(event.currentTarget.value)} />
                </FieldRow>
                {props.checks}
                {props.advice}
                <Notice tone="info" muted icon="cached">{t('schedule.cache')}</Notice>
            </div>
        </Drawer>
    </div>;
}

export function ScheduleDrawer(props: ScheduleProps): JSX.Element {
    const { t } = usePage().translator;
    const { locale } = useKit();
    const { campaign, zone, now, versions } = props;
    const [dates, set] = useState<Dates>(() => datesOf(campaign, zone) ?? { startsAt: 'T00:00', endsAt: 'T00:00' });
    const [note, write] = useState(campaign.note);
    const today = shopTime(now.at, zone);
    const day = dayWords(locale, today);
    const error = campaignError(dates, today);
    const match = !error && meeting({ ...campaign, ...dates }, versions.flatMap(version => {
        const window = datesOf(version, zone);
        return version.kind === 'campaign' && window && window.endsAt > today ? [{ ...version, ...window }] : [];
    }));
    return <Frame {...props} title={t('schedule.title', campaign.name)} label={t('schedule.own')}
        empty={t('schedule.emptyOwn')} when="campaign" error={error} note={note} onNote={write}
        run={() => note === campaign.note ? props.onSchedule(dates) : props.onSchedule(dates, note.trim())}
        advice={<>
            {match && <Notice tone={match.relation === 'overlaps' ? 'warning' : 'info'} muted={match.relation !== 'overlaps'}>
                {t('schedule.' + match.relation, match.other.name, day(match.other.startsAt.slice(0, 10)), day(match.other.endsAt.slice(0, 10)))}
            </Notice>}
            {props.waits ? <Notice tone="warning">{t('schedule.waits')}</Notice>
                : <Notice tone="info" muted>{t('schedule.back')}</Notice>}
        </>}>
        <div class="mega-menu-schedule__dates">
            <DateRow field="takes" value={dates.startsAt} change={startsAt => set({ ...dates, startsAt })} />
            <DateRow field="hands" value={dates.endsAt} change={endsAt => set({ ...dates, endsAt })} />
        </div>
    </Frame>;
}

export function PublicationDrawer(props: PublicationProps): JSX.Element {
    const { t, tn, list } = usePage().translator;
    const { first } = props;
    const now = shopTime(props.now.at, props.zone);
    const [later, choose] = useState(false);
    const [at, set] = useState(() => props.pending ? shopTime(props.pending.at, props.zone) : tomorrow(now));
    const [note, write] = useState('');
    const campaigns = campaignsAhead(props.versions, props.now.at)
        .map(({ name, startsAt }) => t('schedule.from', name, startsAt.day));
    const taking = headersChange(props.reach.placement.place, props.headers);
    const counted = first?.tree && firstPublish(first.tree, first.topCategories);
    const initial = counted ? tn(counted.key, counted.count) : t('schedule.initialUncounted');
    return <Frame {...props} title={t(first ? 'editor.publish.title' : 'editor.publish.regular')}
        label={t(first ? 'schedule.first' : 'schedule.since')} empty={first ? initial : t('schedule.empty')}
        when={later ? at : null} error={later ? publishError(at, now) : null} note={note} onNote={write}
        run={() => props.onPublish(later ? at : undefined, note.trim())}
        advice={<>
            {props.pending && <Notice tone="warning">{t('schedule.replace', props.pending.day, props.pending.time)}</Notice>}
            {campaigns.length > 0 && <Notice tone="info" muted>
                {t(campaigns.length === 1 ? 'schedule.single' : 'schedule.multiple', list(campaigns))}
            </Notice>}
            {taking === 'none' && <Notice tone="info" muted>{t('editor.publish.noHeaders')}</Notice>}
        </>}>
        {taking === 'taken' && <HeadersTaken headers={props.headers} stores={props.reach.stores} />}
        <div class="hui-field">
            <span class="hui-field__label">{t('schedule.when')}</span>
            <RadioCards name="publish-when" label={t('schedule.when')} direction="column" value={later ? 'later' : 'now'}
                options={['now', 'later'].map(value => ({
                    value, label: t('schedule.' + value), description: t('schedule.' + value + 'Help'),
                }))} onChange={value => choose(value === 'later')} />
        </div>
        {later && <div class="mega-menu-schedule__dates"><DateRow field="goes" value={at} change={set} /></div>}
    </Frame>;
}
