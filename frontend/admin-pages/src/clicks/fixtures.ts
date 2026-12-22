/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { spoken } from '../test/spoken.ts';
import type { Bar } from '../shared/domain/fit.ts';
import type { Counted, Destination, Series } from './domain/report.ts';
import type { Words } from './wording/words.ts';

export const destination = (top: string, link: string, title: string, changes: Partial<Destination> = {}): Destination => ({
    top, link, title, barTitle: top === 'A' ? 'Bags' : 'Gear',
    path: top === link ? [] : [top === 'A' ? 'Bags' : 'Gear'], place: top === link ? 'bar' : 'links', ...changes,
});

/** The numbers of the last `length` days, all nothing but the ones named by how many days before the last they are. */
export function days(length: number, named: Readonly<Record<number, number>> = {}): number[] {
    return Array.from({ length }, (_, index) => named[length - 1 - index] ?? 0);
}

export const series = (length: number, wide: Readonly<Record<number, number>> = {}, phone: Readonly<Record<number, number>> = {}): Series =>
    ({ wide: days(length, wide), phone: days(length, phone) });

export const regular = { id: 5, name: '', number: 14, campaign: false };
export const spring = { id: 3, name: 'Spring', number: null, campaign: true };

/** Sixty days up to 28 March: a campaign was live on the last two but one, and one link left the menu since. */
export const counted: Counted = {
    to: '2026-03-28', since: '2026-01-28', today: false,
    clicks: series(60, { 0: 3, 40: 12 }, { 0: 6, 2: 1, 28: 5 }),
    links: [
        { top: 'A', link: 'gone', ...series(60, {}, { 0: 4 }) },
        { top: 'A', link: 'x', ...series(60, { 0: 3, 40: 12 }) },
        { top: 'A', link: 'A', ...series(60, {}, { 0: 2, 28: 5 }) },
        { top: 'B', link: 'same@2', ...series(60, {}, { 2: 1 }) },
    ],
    openings: { since: '2026-01-28', opens: series(60, { 0: 6 }, { 2: 14 }), followed: series(60, { 0: 5 }, { 2: 7 }) },
    live: days(60, { 1: 3, 2: 3 }).map(id => id || 5),
    versions: [regular, spring],
};

export const links = [
    destination('A', 'A', 'Bags'), destination('A', 'x', 'Totes', { path: ['Bags', 'By style'], place: '' }),
    destination('B', 'tab1', 'Cotton', { place: 'tab' }), destination('B', 'tab2', 'Linen', { place: 'tab' }),
    destination('B', 'same@1', 'Red'), destination('B', 'same@2', 'Blue'),
];

/** The bar of a store view, its items named by their click keys. */
export const bar = (view: number, room: number, items: readonly string[]): Bar => ({
    view, campaign: null, font: 'sans-serif', viewport: 1024, room, gap: 0,
    entries: items.map(key => ({
        id: 'part ' + key, key, title: key, was: key, caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0,
        badge: null,
    })),
});

export const sample = {
    menu: 7, store: null, days: 30, device: 'all', off: false, offSince: null, paused: [], failed: false,
    published: true, current: true, now: '2026-03-29',
    menus: [{ id: 7, name: 'Main' }, { id: 8, name: 'Sale' }],
    links, counted, bars: [], fonts: [], ideas: null,
    map: { address: 'https://shop.test/preview?draft=t', items: [{ key: 'A', kind: 'panel' }, { key: 'B', kind: 'tabs' }] },
};

/** Words that say which phrase was asked for, and a day as the calendar writes it. */
export const words: Words = {
    ...spoken, day: date => date.slice(5), weekday: date => 'on ' + date.slice(5), longDay: date => 'long ' + date,
    percent: (value, digits = 1) => (value * 100).toFixed(digits) + '%', change: value => 'by ' + value,
};
