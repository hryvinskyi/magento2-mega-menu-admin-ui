/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';
import { changesInBrief } from '../../shared/changes-in-words.ts';
import type { Facts } from '../document.ts';
import type { Ruler } from '../../shared/domain/fit.ts';
import { wrapRows, type Row } from './bars.ts';
import { ideasLine } from './ideas.ts';
import { leftOutRow } from './left-out.ts';
import { sentences, some } from './words.ts';

export type { Row, Target } from './bars.ts';

const CHANGES = 3;
/** The rule a visitor's customer group is asked with, and the group of visitors who are not signed in. */
const AUDIENCE = { field: 'customer_group', guest: '0' };

function draftRow({ draft, live, course, groups, parts, storeCode }: Facts, words: Translator): Row | null {
    const { t, tn } = words;
    if (!draft) return null;
    const row = { icon: 'info', action: t('overview.review'), target: { page: 'editor', version: null } } as const;
    if (!draft.published) {
        return { ...row, title: t('overview.draft.first'), detail: t('overview.draft.firstNote', draft.saved.date) };
    }
    const changes = draft.after ? changesInBrief(draft.changes, {
        before: draft.before ?? undefined, after: draft.after, placementChanged: draft.placementChanged,
        storeCode, parts, words, audience: { ...AUDIENCE, names: new Map(groups.map(one => [one.value, one.label])) },
    }) : [];
    const count = changes.length;
    if (!count) return null;
    const next = course[0];
    const follows = next?.kind === 'campaign' ? next.name : null;
    const under = () => (follows === null ? tn('overview.draft.under', count, live?.name ?? '')
        : tn('overview.draft.underBoth', count, live?.name ?? '', follows));
    return {
        ...row, title: tn('overview.changes', count),
        detail: sentences(t('overview.draft.saved', draft.saved.date, some(changes, words, CHANGES).join(', ')),
            live?.kind === 'campaign' ? under() : ''),
    };
}

/**
 * Everything on the desk, what visitors meet now before what is due, and what only waits for an answer last. No bar is
 * told of before there is a ruler to measure it with.
 */
export function deskRows(facts: Facts, ruler: Ruler | null, words: Translator): readonly Row[] {
    const { t, tn, list } = words;
    const { views, hidden, findings, ideas } = facts;
    const late = views.filter(view => view.now && !view.now.current).map(view => view.name);
    const rows: Row[] = [];
    if (late.length) {
        rows.push({ icon: 'warning', title: t('overview.late.title', list(some(late, words))), detail: t('overview.late.detail'),
            action: t('overview.versions'), target: { page: 'versions' } });
    }
    rows.push(...hidden.map((thing): Row => ({ icon: 'warning', ...leftOutRow(thing, words),
        action: tn('overview.see', thing.places.length), target: { page: 'editor', version: thing.version } })));
    if (ruler) rows.push(...wrapRows({ ...facts, ruler }, words));
    rows.push(...findings.map(({ title, detail, version }): Row => ({ icon: 'warning', title, detail,
        action: t('overview.open'), target: { page: 'editor', version } })));
    const draft = draftRow(facts, words);
    if (draft) rows.push(draft);
    if (ideas) {
        const waiting = ideas.own + ideas.drafted;
        rows.push({ icon: 'info', title: tn('overview.suggest', waiting), detail: ideasLine(ideas, words),
            action: tn('overview.suggestions', waiting), target: { page: 'suggestions', store: ideas.store } });
    }
    return rows;
}
