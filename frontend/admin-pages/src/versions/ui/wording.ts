/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';
import { changesInWords, type ChangeRow } from '../../shared/changes-in-words.ts';
import { dayWords } from '../../shared/day-words.ts';
import type { VersionKind } from '../../shared/domain/menu-versions.ts';
import { campaignsWait } from '../../shared/scheduling.ts';
import type { Facts } from '../adapters/document.ts';
import { daysBetween, liveAt, localDay, startOf, type Row, type Version } from '../domain/timeline.ts';

export function nameOf(v: Pick<Version, 'name' | 'kind' | 'number'>, t: Translator['t']) {
    const label = v.kind === 'campaign' ? v.name : t('versions.regular');
    return v.kind === 'regular' && v.number !== null ? t('versions.number', label, v.number) : label;
}

export function comparisons(data: Facts, words: Translator, locale: string) {
    const rows = new Map<number, ChangeRow[]>();
    const written = dayWords(locale, data.today);
    for (const v of data.versions) {
        const after = data.sides.get(v.id);
        if (!after || v.comparedWith === null) continue;
        const before = data.sides.get(v.comparedWith);
        rows.set(v.id, changesInWords(data.changes(v.id), {
            before, after, words, parts: data.parts, storeCode: data.storeCode, vocabulary: data.vocabulary,
            placementChanged: v.kind === 'draft' && data.placementChanged,
            sentence: { and: words.t('editor.rule.and'), or: words.t('editor.rule.or'),
                day: day => written(day) || day },
        }));
    }
    return (v: Version) => rows.get(v.id) ?? [];
}

export function upcoming(data: Facts) {
    const live = liveAt(data.versions, data.now.at);
    const next = data.versions.flatMap(v => {
        const at = startOf(v);
        return at && at.at > data.now.at ? [{ v, at }] : [];
    }).sort((a, b) => a.at.at.localeCompare(b.at.at) || b.v.id - a.v.id);
    const change = next.find(({ v, at }) => liveAt(data.versions, at.at)?.id === v.id);
    const until = live?.endsAt && (!change || change.at.at >= live.endsAt.at) ? live.endsAt : null;
    return { live, change, until };
}

export function summary(data: Facts, t: Translator['t']) {
    const { live, change, until } = upcoming(data);
    const title = (v: Version) => v.kind === 'campaign' ? v.name : t('versions.regular');
    const badge = live ? t('versions.live', title(live)) : t('versions.noVersion');
    const after = until && liveAt(data.versions, until.at);
    const line = until ? t('versions.until', until.day, until.time,
        after?.kind === 'campaign' ? after.name : t('versions.theRegular'))
        : change ? t('versions.next', nameOf(change.v, t), change.at.day, change.at.time) : t('versions.nothing');
    return { badge, line };
}

export function substitute(data: Facts, version: Version, t: Translator['t']) {
    const replacement = liveAt(data.versions, version.startsAt && version.startsAt.at > data.now.at
        ? version.startsAt.at : data.now.at, version.id);
    return replacement?.kind === 'campaign' ? t('versions.quoted', replacement.name) : t('versions.theRegular');
}

export function rowText(row: Row, data: Facts, changes: readonly ChangeRow[], words: Translator) {
    const { version: v, state } = row;
    const { t, tn } = words;
    const live = liveAt(data.versions, data.now.at);
    const showing = v.id === live?.id;
    const waiting = state === 'current' && !showing;
    const labels = {
        current: waiting && live?.endsAt ? t('versions.back', live.endsAt.date) : t('versions.current'),
        draft: t('versions.draft'), undated: t('versions.undated'), scheduled: t('versions.scheduled'),
        pending: t('versions.scheduled'), active: t(showing ? 'versions.current' : 'versions.waiting'),
        ended: t('versions.endedBadge'), replaced: t('versions.replaced'),
    };
    const saved = t('versions.saved', v.savedAt.date, v.savedAt.time, v.savedBy);
    const when = () => {
        if (row.group === 'draft') return (v.kind === 'campaign' ? t('versions.noDates') + ' ' : '') + saved;
        if (v.startsAt && v.endsAt) {
            const start = localDay(v.startsAt.at, data.zone);
            const end = localDay(v.endsAt.at, data.zone);
            const days = daysBetween(start, end);
            const period = [t('versions.window', v.startsAt.day, v.startsAt.time, v.endsAt.day, v.endsAt.time),
                days ? tn('versions.days', days) : t('versions.lessDay')];
            if (state === 'scheduled') period.push(start === data.today ? t('versions.startsToday')
                : t('versions.starts', tn('versions.days', daysBetween(data.today, start))));
            if (state === 'active') period.push(end === data.today ? t('versions.endsToday')
                : t('versions.more', daysBetween(data.today, end)));
            return period.join(' · ');
        }
        if (!v.liveFrom) return saved;
        if (state === 'pending') return t('versions.pending', v.liveFrom.day, v.liveFrom.time, v.savedBy);
        const next = data.versions.flatMap(other => other.liveFrom && other.liveFrom.at > (v.liveFrom?.at ?? '')
            ? [other.liveFrom] : []).sort((a, b) => a.at.localeCompare(b.at))[0];
        if (state === 'replaced' && next) {
            return v.liveFrom.date === next.date ? t('versions.pastRegularDay', next.date, v.savedBy)
                : t('versions.pastRegular', v.liveFrom.date, next.date, v.savedBy);
        }
        return t('versions.since', v.liveFrom.day, v.liveFrom.time, v.savedBy)
            + (waiting && live?.endsAt ? ' ' + t('versions.instead', live.name, live.endsAt.day) : '');
    };
    const note = v.note.trim().replace(/\.$/, '');
    const titles = [...new Set(changes.map(change => change.title.replace(/^./, c => c.toLowerCase())))].join('; ');
    const asked = state === 'draft' ? data.asked : null;
    const before = data.versions.find(other => other.id === v.comparedWith)?.number;
    const what: Record<VersionKind, () => string> = {
        draft: () => changes.length ? tn('versions.sinceLive', changes.length, titles) : '',
        campaign: () => changes.length ? tn('versions.own', changes.length, note || titles) : note && note + '.',
        regular: () => note ? note + '.' : changes.length && before
            ? tn('versions.sinceBefore', changes.length, before, titles) : '',
    };
    const details = [
        v.restoredFrom === null ? '' : t('versions.restoredFrom', v.restoredFrom), what[v.kind](),
        v.kind === 'campaign' && state !== 'ended' && campaignsWait(data.liveVersion, data.pending)
            ? t('versions.campaignWaits') : '',
        asked ? t('editor.publish.asked', asked.by, asked.on.date) : '',
    ].filter(line => line !== '');
    return { title: nameOf(v, t), status: labels[state], showing, when: when(), details };
}
