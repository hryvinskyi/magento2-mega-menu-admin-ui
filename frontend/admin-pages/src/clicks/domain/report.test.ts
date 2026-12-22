/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { counted, destination, links, series } from '../fixtures.ts';
import { report, sorted } from './report.ts';

it('every figure belongs to the chosen days, and the days before them are what it is compared with', () => {
    const month = report(counted, links, 30, 'all');
    assert.deepEqual([month.from, month.to, month.priorFrom, month.priorTo],
        ['2026-02-27', '2026-03-28', '2026-01-28', '2026-02-26']);
    assert.deepEqual([month.total, month.previous, month.delta], [15, 12, 0.25]);
    assert.deepEqual(month.days.at(-1), { day: '2026-03-28', prior: '2026-02-26', clicks: 9, before: 0,
        live: { id: 5, name: '', number: 14, campaign: false } });
    assert.equal(month.links.find(link => link.link === 'x')?.clicks, 3);
    const grown = report({ ...counted, clicks: series(60, { 0: 13, 40: 12 }) }, links, 30, 'all');
    assert.equal(grown.delta, 0.083, 'A change is told to a tenth of a percent.');
});

it('a kind of screen narrows the clicks, while the share on phones is still of all screens', () => {
    const wide = report(counted, links, 7, 'wide');
    assert.deepEqual([wide.total, wide.phones, wide.all], [3, 7, 10]);
    assert.equal(wide.links.find(link => link.link === 'same@2')?.clicks, 0);
});

it('a comparison needs the whole earlier period, and a younger count shortens the days themselves', () => {
    const young = { ...counted, since: '2026-01-29', clicks: series(59, { 0: 3 }) };
    assert.deepEqual([report(young, links, 30, 'all').previous, report(young, links, 30, 'all').short], [null, false]);
    const quarter = report(young, links, 90, 'all');
    assert.deepEqual([quarter.days.length, quarter.from, quarter.short], [59, '2026-01-29', true]);
});

it('a link that left the menu still counts for its item and for the total, and is not listed', () => {
    const { ranking, links: listed, gone, total } = report(counted, links, 30, 'all');
    assert.deepEqual(ranking, [{ top: 'A', title: 'Bags', clicks: 14 }, { top: 'B', title: 'Gear', clicks: 1 }]);
    assert.deepEqual([gone, total, listed.length], [4, 15, 6]);
});

it('an item that left the bar takes no place in the ranking', () => {
    const { ranking, gone } = report(counted, links.filter(link => link.top !== 'A'), 30, 'all');
    assert.deepEqual([ranking.map(item => item.title), gone], [['Gear'], 14]);
});

it('the least used item is compared with the most used one only when it was clicked at all and earns less', () => {
    assert.deepEqual(report(counted, links, 30, 'all').least, { title: 'Gear', clicks: 1, leader: 'Bags', times: 14 });
    const unused = [...links, destination('C', 'C', 'Gifts', { barTitle: 'Gifts' })];
    assert.deepEqual(report(counted, unused, 30, 'all').least, { title: 'Gifts', clicks: 0, leader: 'Bags', times: null });
    assert.equal(report(counted, links.filter(link => link.top === 'A'), 30, 'all').least?.times, null);
    assert.equal(report(counted, [], 30, 'all').least, null);
});

it('the openings that led to a click are a share of all openings, never above the whole', () => {
    assert.deepEqual(report(counted, links, 30, 'all').openings, { count: 20, share: 0.6, from: null });
    assert.deepEqual(report(counted, links, 30, 'phone').openings, { count: 14, share: 0.5, from: null });
    const late = { ...counted, openings: { since: '2026-03-28', opens: series(60, { 0: 2 }), followed: series(60, { 0: 3 }) } };
    assert.deepEqual(report(late, links, 30, 'all').openings, { count: 2, share: 1, from: '2026-03-28' });
});

it('openings that were not counted yet are unknown, not none', () => {
    const reads = (since: string | null) => report({ ...counted, openings: {
        since, opens: series(60), followed: series(60) } }, links, 30, 'all').openings;
    assert.deepEqual(reads(null), { count: null, share: null, from: null });
    assert.deepEqual(reads('2026-03-29'), { count: null, share: null, from: '2026-03-29' });
    assert.deepEqual(reads('2026-01-28'), { count: 0, share: null, from: null });
});

it('links are listed by clicks, by name or by their share on phones, a link without clicks last', () => {
    const { links: rows } = report(counted, links, 30, 'all');
    const names = (order: 'title' | 'clicks' | 'phones') => sorted(rows, order, false).map(row => row.title);
    assert.deepEqual(names('clicks').slice(0, 3), ['Bags', 'Totes', 'Blue']);
    assert.deepEqual(names('title').slice(0, 2), ['Bags', 'Blue']);
    assert.deepEqual(names('phones').slice(0, 3), ['Bags', 'Blue', 'Totes']);
    assert.equal(sorted(rows, 'title', true)[0]?.title, 'Totes');
});
