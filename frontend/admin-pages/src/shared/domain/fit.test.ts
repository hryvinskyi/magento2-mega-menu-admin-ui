/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { answers, measured, type Bar } from './fit.ts';

const letters = (text: string) => text.length * 10;
const entry = { key: '', caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0, badge: null };
const bar = (entries: readonly Partial<Bar['entries'][number]>[], room: number): Bar => ({
    view: 1, campaign: null, font: 'sans-serif', viewport: 1024, gap: 20, room,
    entries: entries.map((one, index) => ({ ...entry, id: 'i' + index, title: '', was: null, ...one })),
});

it('a bar wraps one pixel beyond the room its theme leaves', () => {
    const held = [{ title: 'Sale', was: 'Sale', extra: 24 }, { title: 'Bags', was: 'Bags' }];
    assert.equal(measured(bar(held, 124), letters).wraps, false);
    assert.equal(measured(bar(held, 123), letters).wraps, true);
});

it('capitals, the letter spacing, the badge and the submenu mark all take room', () => {
    const seen: string[] = [];
    const { width } = measured(bar([{ title: 'Sale', caps: true, spacing: 150, suffix: ' ▾', extra: 7 }], 500), text => {
        seen.push(text);
        return letters(text);
    });
    assert.deepEqual(seen, ['SALE ▾']);
    assert.equal(width, 60 + 4 * 1.5 + 7);
});

it('a badge is measured in its own type, in capitals where the title is', () => {
    const badge = { text: 'New', size: 10, weight: 700, spacing: 40 };
    const seen: string[] = [];
    const { width } = measured(bar([{ title: 'Bags', caps: true, badge, extra: 19 }], 500), (text, size, weight) => {
        seen.push([text, size, weight].join());
        return letters(text);
    });
    assert.ok(seen.includes('NEW,10,700'), seen.join(' | '));
    assert.equal(width, 40 + 30 + 3 * 0.4 + 19);
});

it('names the title that made the bar wider than the regular menu’s, and what stood there', () => {
    const { usual, grown } = measured(bar([
        { title: 'Black Friday', was: 'Sale' }, { title: 'New in', was: 'New' }, { title: 'About', was: 'About us' },
    ], 500), letters);
    assert.deepEqual(grown, { title: 'Black Friday', was: 'Sale' });
    assert.equal(usual, 40 + 30 + 80 + 2 * 20);
});

it('an item the regular menu does not have counts in full towards what grew', () => {
    const { usual, grown } = measured(bar([{ title: 'Gifts' }, { title: 'Sales', was: 'Sale' }], 500), letters);
    assert.deepEqual(grown, { title: 'Gifts', was: null });
    assert.equal(usual, 40);
});

it('a suggestion answers a wrapped bar only when the bar fits after it', () => {
    const wrapped = bar([{ id: 'j', title: 'Journal' }, { id: 'a', title: 'About' }, { id: 'b', title: 'Bags' }], 120);
    const move = { view: 1, part: 'j', current: 'Journal', proposed: 'About' };
    assert.equal(answers(wrapped, { ...move, kind: 'move' }, letters), true);
    assert.equal(answers(wrapped, { ...move, kind: 'move', part: 'b' }, letters), false);
    assert.equal(answers(wrapped, { ...move, kind: 'title', proposed: 'News' }, letters), false);
    assert.equal(answers({ ...wrapped, room: 170 }, { ...move, kind: 'title', proposed: 'News' }, letters), true);
    assert.equal(answers(wrapped, { ...move, kind: 'move', view: 2 }, letters), false);
});
