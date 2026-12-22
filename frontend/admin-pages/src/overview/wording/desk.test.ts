/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import { calmDesk, moment, overviewData } from '../../test/overview-fixtures.ts';
import { readOverview } from '../document.ts';
import { deskRows } from './desk.ts';

const letters = { width: (text: string) => text.length, missing: new Set<string>() };
const rows = (changes: object = {}) =>
    deskRows(readOverview({ ...overviewData, ...changes }, '$'), letters, words);
const entry = { key: '', caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0, badge: null };
const bar = (view: number, campaign: number | null) => ({ view, campaign, font: 'sans-serif', viewport: 1024, room: 944, gap: 0,
    entries: [{ ...entry, id: 's', title: 'Black Friday −20%', was: campaign ? 'Sale' : 'Black Friday −20%', extra: 940 }] });

it('puts what visitors meet now first, then what is due, then the draft and the suggestions', () => {
    const views = overviewData.views.map((view, index) => (index ? view : { ...view, now: { ...view.now, current: false } }));
    assert.deepEqual(rows({ views, bars: [bar(1, 5), bar(2, null)] }).map(row => [row.icon, row.title]), [
        ['warning', 'overview.late.title(English)'],
        ['warning', 'overview.off.unknown(Care guide)'],
        ['warning', 'overview.wrap.due(Black Friday|Fri 27 Nov|1024)'],
        ['warning', 'overview.wrap.view(Deutsch|1024)'],
        ['warning', 'The banner “Sale” has no alternative text'],
        ['info', 'overview.changes.one(1)'],
        ['info', 'overview.suggest.other(2)'],
    ]);
});

it('a desk with nothing to do has no rows', () => {
    assert.deepEqual(rows(calmDesk), []);
});

it('the draft says when it was saved and what it changes, and ends with how many more there are', () => {
    const renamed = overviewData.draft.changes[0];
    const said = 'change.brief.renamed(change.brief.quoted(Bags)|change.brief.quoted(Purses))';
    const draft = (count: number) => rows({ draft: { ...overviewData.draft,
        changes: Array.from({ length: count }, () => renamed) } }).find(row => row.action === 'overview.review');
    assert.equal(draft(1)?.detail, 'overview.draft.saved(17 Nov|' + said + ')');
    assert.equal(draft(3)?.title, 'overview.changes.other(3)');
    assert.equal(draft(5)?.detail, 'overview.draft.saved(17 Nov|' + [said, said, said, 'overview.more.other(2)'].join(', ') + ')');
});

it('during a campaign the draft says that it shows under the campaign, and in the one that follows', () => {
    const live = { kind: 'campaign', name: 'Black Friday', number: null, since: moment('Fri 27 Nov') };
    const next = { kind: 'campaign', name: 'Gifts', at: moment('Tue 1 Dec'), days: 4, returns: false };
    const detail = (course: object[]) => rows({ live, course }).find(row => row.action === 'overview.review')?.detail ?? '';
    assert.match(detail([next]), / overview\.draft\.underBoth\.one\(1\|Black Friday\|Gifts\)$/);
    assert.match(detail(overviewData.course.slice(1)), / overview\.draft\.under\.one\(1\|Black Friday\)$/);
});

it('a menu that was never published says what visitors see until it is', () => {
    const [row] = rows({ ...calmDesk, live: null, draft: { ...overviewData.draft, published: false, base: null, changes: [] } });
    assert.deepEqual([row?.title, row?.detail], ['overview.draft.first', 'overview.draft.firstNote(17 Nov)']);
});

it('the suggestions open on the store view that has them waiting', () => {
    const row = rows().find(one => one.action === 'overview.suggestions.other(2)');
    assert.deepEqual(row?.target, { page: 'suggestions', store: 2 });
});

it('the button of a single link or suggestion speaks of one', () => {
    const [thing] = overviewData.hidden;
    const ideas = { own: 1, drafted: 0, store: 2, kinds: [] };
    assert.deepEqual(rows({ ...calmDesk, hidden: [{ ...thing, places: thing?.places.slice(0, 1) }], ideas }).map(row => row.action),
        ['overview.see.one(1)', 'overview.suggestions.one(1)']);
});
