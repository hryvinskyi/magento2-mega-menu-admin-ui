/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import type { Bar } from '../../shared/domain/fit.ts';
import { wrapRows } from './bars.ts';

const letters = { width: (text: string) => text.length, missing: new Set<string>() };
const views = [{ id: 1, name: 'English' }, { id: 2, name: 'Deutsch' }, { id: 3, name: 'Polski' }];
const entry = { key: '', caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0, badge: null };
const bar = (view: number, campaign: number | null, extra: number, title = 'Sale', was: string | null = 'Sale'): Bar => ({
    view, campaign, font: 'sans-serif', viewport: 1024, room: 944, gap: 0,
    entries: [{ ...entry, id: 's', title, was, extra }],
});
const sale = (view: number, extra: number) => bar(view, 5, extra, 'Black Friday −20%');
const due = { id: 5, name: 'Black Friday', day: 'Fri 27 Nov', days: 9, live: false };
const rows = (bars: readonly Bar[], campaign = due, fixes: Parameters<typeof wrapRows>[0]['fixes'] = [], ruler = letters) =>
    wrapRows({ bars, views, campaigns: [campaign], fixes, ruler }, words);

it('one row holds every store view a campaign wraps, with the title that did it and the days left', () => {
    assert.deepEqual(rows([sale(1, 955), sale(2, 1027), sale(3, 900)]), [{
        icon: 'warning', title: 'overview.wrap.due(Black Friday|Fri 27 Nov|1024)',
        detail: 'overview.wrap.wider(Black Friday −20%|Sale|overview.wrap.needs(English|972)+overview.wrap.also(Deutsch|1044)|944)'
            + ' overview.wrap.days.other(9)',
        action: 'overview.open', target: { page: 'editor', version: 5, store: 1 },
    }]);
});

it('a live campaign says what the visitors of small screens get', () => {
    const [row] = rows([sale(1, 955)], { ...due, live: true });
    assert.equal(row?.title, 'overview.wrap.live(Black Friday|1024)');
    assert.match(row?.detail ?? '', /^overview\.wrap\.now overview\.wrap\.wider\(.*\) overview\.wrap\.laptops$/);
    assert.match(rows([{ ...sale(1, 955), viewport: 768 }], { ...due, live: true })[0]?.detail ?? '', /overview\.wrap\.tablets$/);
});

it('a campaign that starts today has no days left, and one that adds an item names it', () => {
    assert.match(rows([sale(1, 955)], { ...due, days: 0 })[0]?.detail ?? '', /overview\.wrap\.today$/);
    assert.match(rows([bar(1, 5, 955, 'Gifts', null)])[0]?.detail ?? '', /^overview\.wrap\.added\(Gifts\|/);
});

it('a campaign is not blamed for a bar that already wraps as wide without it', () => {
    assert.deepEqual(rows([bar(1, 5, 955)]), []);
});

it('a wrapped regular bar has a row for its store view, with the suggestion that would fix it', () => {
    const wrapped = { ...bar(3, null, 0), entries: [
        { ...entry, id: 'j', title: 'Journal', was: 'Journal', extra: 93 },
        { ...entry, id: 'a', title: 'About', was: 'About', extra: 892 },
    ] };
    const fix = { view: 3, kind: 'move' as const, part: 'j', current: 'Journal', proposed: 'About' };
    assert.deepEqual(rows([wrapped], due, [{ ...fix, part: 'gone' }, fix]), [{
        icon: 'warning', title: 'overview.wrap.view(Polski|1024)',
        detail: 'overview.wrap.need(997|944) overview.wrap.move(Journal|About)',
        action: 'overview.ideasOpen', target: { page: 'suggestions', store: 3 },
    }]);
    assert.deepEqual(rows([wrapped]).map(({ detail, action, target }) => ({ detail, action, target })), [{
        detail: 'overview.wrap.need(997|944)', action: 'overview.open',
        target: { page: 'editor', version: null, store: 3 },
    }]);
});

it('more than three store views that wrap share one row', () => {
    const many = [1, 2, 3, 4, 5].map(id => ({ id, name: 'View ' + id }));
    const found = wrapRows({ views: many, campaigns: [], fixes: [], ruler: letters,
        bars: many.map(view => bar(view.id, null, 950)) }, words);
    assert.equal(found.length, 1);
    assert.equal(found[0]?.title, 'overview.wrap.views.other(5|1024)');
    assert.match(found[0]?.detail ?? '', /overview\.wrap\.also\(View 4\|954\)\+overview\.more\.one\(1\)/);
});

it('a width that was not measured in the font of its bar is said to be an estimate, right after it', () => {
    const estimated = { ...letters, missing: new Set(['Hyva']) };
    const details = (...bars: readonly Bar[]) => rows(bars, due, [], estimated).map(({ detail }) => detail);
    const inHyva = (one: Bar): Bar => ({ ...one, font: 'Hyva' });
    assert.match(details(sale(1, 955), inHyva(sale(2, 1027)))[0] ?? '',
        /^overview\.wrap\.wider\(.*\) bar\.estimated overview\.wrap\.days\.other\(9\)$/);
    assert.deepEqual(details(bar(1, null, 950), inHyva(bar(2, null, 950))),
        ['overview.wrap.need(954|944)', 'overview.wrap.need(954|944) bar.estimated']);
    assert.match(rows([1, 2, 3].map(view => bar(view, null, 950)).concat(inHyva(bar(4, null, 950))), due, [], estimated)[0]?.detail ?? '',
        /^overview\.wrap\.all\(.*\) bar\.estimated$/);
});
