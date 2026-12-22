/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { Bar } from '../../shared/domain/fit.ts';
import { roomFor } from './bar-room.ts';

const letters = { width: (text: string) => text.length * 10, missing: new Set<string>() };
const entry = { key: '', was: null, caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0, badge: null };
const bar = (view: number, room: number, titles: Record<string, string>): Bar => ({
    view, campaign: null, font: 'sans-serif', viewport: 1024, gap: 20, room,
    entries: Object.entries(titles).map(([id, title]) => ({ ...entry, id, title })),
});
const move = { action: 'move', target: 'j', proposed: 'About' } as const;
const shorter = { action: 'title', target: 'g', proposed: 'Gifts' } as const;
const english = { j: 'Journal', a: 'About' };

it('a move out of the bar is told by the store view whose bar lacks the most room', () => {
    const bars = [bar(1, 130, english), bar(2, 115, { j: 'Dziennik', a: 'O nas' }), bar(3, 135, english)];
    assert.deepEqual(roomFor(move, 1, bars, letters), { view: 2, viewport: 1024, room: 115, width: 150, after: 50, estimated: false });
});

it('a move says nothing of a bar that has room already, or would take a second line without the item too', () => {
    assert.equal(roomFor(move, 1, [bar(1, 140, english)], letters), null);
    assert.equal(roomFor(move, 1, [bar(1, 49, english)], letters), null);
    assert.ok(roomFor(move, 1, [bar(1, 50, english)], letters));
});

it('a shorter title is told by the bar of its own store view, with room to spare or without', () => {
    const titles = { g: 'Gift cards', a: 'About' };
    const bars = [bar(1, 100, titles), bar(2, 180, titles)];
    assert.deepEqual(roomFor(shorter, 2, bars, letters), { view: 2, viewport: 1024, room: 180, width: 170, after: 120, estimated: false });
    assert.deepEqual(roomFor(shorter, 2, [bar(2, 120, titles)], letters),
        { view: 2, viewport: 1024, room: 120, width: 170, after: 120, estimated: false });
});

it('what stands in no bar, or is no matter of its width, has no room to speak of', () => {
    const bars = [bar(1, 100, english)];
    assert.equal(roomFor(shorter, 1, bars, letters), null);
    assert.equal(roomFor({ ...move, action: 'translation' }, 1, bars, letters), null);
});

it('what is told is an estimate when the font of that very bar is not here', () => {
    const bars = [bar(1, 130, english), { ...bar(2, 100, english), font: 'Hyva' }];
    const told = (font: string) => roomFor(move, 1, bars, { ...letters, missing: new Set([font]) })?.estimated;
    assert.deepEqual([told('Hyva'), told('sans-serif')], [true, false]);
});
