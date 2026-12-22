/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import { leftOutRow } from './left-out.ts';

const at = { at: '2026-11-17 15:40:00', date: '17 Nov', day: 'Tue 17 Nov', time: '16:40' };
const care = { kind: 'cms', state: 'off' as const, name: 'Care guide', at, ago: 1, views: [], kept: false, version: null,
    places: [{ item: 'Bags', under: 'Looking after it' }, { item: 'About', under: null }] };

for (const [what, change, title] of [
    ['yesterday', {}, 'overview.off.yesterday(Care guide|16:40)'],
    ['today', { ago: 0 }, 'overview.off.today(Care guide|16:40)'],
    ['an earlier day', { ago: 6 }, 'overview.off.on(Care guide|Tue 17 Nov|16:40)'],
    ['at a time nobody kept', { at: null, ago: null }, 'overview.off.unknown(Care guide)'],
    ['not in some store views', { state: 'absent' as const, views: ['Deutsch', 'Polski'] },
        'overview.off.absent(Care guide|Deutsch+Polski)'],
    ['gone for good', { state: 'gone' as const, name: '' }, 'overview.off.gone.cms'],
] as const) {
    it('says when a page the menu links to was switched off: ' + what, () => {
        assert.equal(leftOutRow({ ...care, ...change }, words).title, title);
    });
}

it('names every place a link was taken from and what to do about it', () => {
    assert.equal(leftOutRow(care, words).detail,
        'overview.off.left.other(2|overview.off.and(overview.off.under(Bags|Looking after it)|overview.off.in(About))|Overview.word.2)'
        + ' overview.off.safe overview.off.advice.cms.other(2)');
    assert.equal(leftOutRow({ ...care, places: [{ item: '', under: null }] }, words).detail,
        'overview.off.left.one(1|overview.off.bar|1) overview.off.safe overview.off.advice.cms.one(1)');
});

it('a shop that keeps such links is told that visitors land on a missing page', () => {
    assert.equal(leftOutRow({ ...care, kept: true, places: care.places.slice(1) }, words).detail,
        'overview.off.kept.one(1|overview.off.in(About)|1) overview.off.lost overview.off.advice.cms.one(1)');
});

it('a long list of places ends with how many more there are', () => {
    const places = ['A', 'B', 'C', 'D', 'E', 'F'].map(item => ({ item, under: null }));
    assert.match(leftOutRow({ ...care, places }, words).detail,
        /off\.in\(D\)\|overview\.off\.places\.other\(2\)\)/);
});
