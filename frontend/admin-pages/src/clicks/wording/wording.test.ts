/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { bar, counted, destination, links, regular, series, spring, words } from '../fixtures.ts';
import { report } from '../domain/report.ts';
import { leastNote, openingsNote, totalNote } from './figures.ts';
import { hintsOf } from './hints.ts';
import { liveKey, liveLine, liveName, runTitle } from './live.ts';
import { placeOf } from './links.ts';
import { scopeLine } from './scope.ts';

const month = report(counted, links, 30, 'all');
const slice = (changes: object) => ({ menu: 'Main', report: { ...month, ...changes }, paused: [] });

it('the total is set against the same number of days before, or says since when there is anything', () => {
    assert.equal(totalNote(month, words), 'clicks.against(12|30|01-28|02-26)');
    assert.equal(totalNote({ ...month, previous: null }, words), 'clicks.noEarlier(01-28)');
});

it('openings say how many led to a click, and from when they are counted when that is inside the slice', () => {
    const note = (openings: typeof month.openings) => openingsNote({ ...month, openings }, words);
    assert.equal(note({ count: 20, share: 0.606, from: null }), 'clicks.opens.share(61%)');
    assert.equal(note({ count: 20, share: 0.5, from: '2026-03-20' }), 'clicks.opens.share(50%) clicks.opens.since(03-20)');
    assert.equal(note({ count: 3, share: 1, from: null }), 'clicks.opens.all');
    assert.equal(note({ count: 0, share: null, from: null }), 'clicks.opens.none');
    assert.equal(note({ count: null, share: null, from: '2026-03-29' }), 'clicks.opens.later(03-29)');
    assert.equal(note({ count: null, share: null, from: null }), 'clicks.opens.never');
});

it('the least used item is said to be outearned only when a number stands for it', () => {
    assert.equal(leastNote(month, words), 'clicks.leastNote.one(1|6.7%) clicks.outearned(Bags|14)');
    const unused = report(counted, [...links, destination('C', 'C', 'Gifts')], 30, 'all');
    assert.equal(leastNote(unused, words), 'clicks.leastNote.other(0|0.0%)');
    assert.equal(leastNote(report({ ...counted, clicks: series(60), links: [] }, links, 30, 'all'), words), 'clicks.noHits');
    assert.equal(leastNote(report(counted, [], 30, 'all'), words), 'clicks.noItems');
});

it('the scope line names the menu and the days, and why they are fewer than asked for', () => {
    assert.equal(scopeLine(slice({}), words), 'clicks.scope(Main|02-27|03-28)');
    assert.equal(scopeLine(slice({ short: true }), words), 'clicks.scope.short.other(30|Main|02-27|03-28|01-28)');
    const first = { short: true, from: '2026-03-28', days: month.days.slice(-1) };
    assert.equal(scopeLine(slice(first), words), 'clicks.scope.day(Main|03-28|01-28)');
    assert.equal(scopeLine(slice({ ...first, today: true }), words), 'clicks.scope.today(Main|03-28)');
    assert.equal(scopeLine({ ...slice({}), paused: ['Polski', 'Deutsch'] }, words),
        'clicks.scope(Main|02-27|03-28) clicks.scope.paused(Polski+Deutsch)');
});

it('a version is named by its campaign or as the regular menu, and one no longer kept has no name', () => {
    const lost = { ...regular, id: 0, number: null };
    assert.deepEqual([regular, spring, lost].map(version => liveName(version, words)), ['clicks.regular', 'Spring', null]);
    const run = { version: regular, from: '2026-03-01', to: '2026-03-04', start: 0, share: 1 };
    assert.equal(runTitle(run, words), 'clicks.live.run(clicks.live.version(clicks.regular|14)|03-01|03-04)');
    assert.equal(runTitle({ ...run, version: spring, to: run.from }, words), 'clicks.live.day(Spring|03-01)');
    assert.equal(runTitle({ ...run, version: lost }, words), 'clicks.period(03-01|03-04)');
});

it('the key of the strip names each campaign once and has a kind only when it was live', () => {
    const run = (version: typeof regular | typeof spring) =>
        ({ version, from: '2026-03-01', to: '2026-03-01', start: 0, share: 1 });
    assert.deepEqual(liveKey([run(regular), run(spring), run(regular), run(spring)], words),
        [{ campaign: false, text: 'clicks.live.regular' }, { campaign: true, text: 'clicks.live.campaign(Spring)' }]);
    assert.deepEqual(liveKey([run(spring)], words).map(entry => entry.campaign), [true]);
    const lost = { ...regular, number: null };
    assert.deepEqual(liveKey([run(lost), run(spring)], words).map(entry => entry.campaign), [true]);
});

it('whoever does not see the strip hears each version with its days, one no longer kept included', () => {
    const run = { version: regular, from: '2026-03-01', to: '2026-03-04', start: 0, share: 1 };
    const lost = { ...run, version: { ...regular, number: null }, to: run.from };
    assert.equal(liveLine([run, lost], words), 'clicks.live.aria(clicks.live.from(clicks.live.numbered(clicks.regular|14)'
        + '|03-01|03-04)+clicks.live.on(clicks.live.forgotten|03-01))');
});

it('a link stands in the bar, or under its item and then its heading or the kind of thing it is', () => {
    const [bar, styled, tab] = links;
    assert.deepEqual([bar, styled, tab].map(link => link && placeOf(link, words)),
        ['clicks.place.bar', 'Bags › By style', 'Gear › clicks.place.tab']);
});

const grounds = {
    report: month, bars: [bar(3, 30, ['A', 'B'])], ideas: [], ruler: { width: (text: string) => text.length * 10, missing: new Set<string>() },
    views: [{ id: 2, name: 'Deutsch' }, { id: 3, name: 'Polski' }],
};
const move = { part: 'part B', into: 'About', title: 'Move Gear', text: '1 of 15.' };
const add = { part: '', into: '', title: 'Add Straps', text: '184 searches.' };

it('the least used item is said to be hardly used from a hundred clicks on, at one in a hundred of them', () => {
    const titles = (all: number, least: number) => {
        const used = [{ top: 'A', link: 'A', ...series(60, { 0: all - least }) }, { top: 'B', link: 'B', ...series(60, { 0: least }) }];
        const slice = report({ ...counted, clicks: series(60, { 0: all }), links: used }, links, 30, 'all');
        return hintsOf({ ...grounds, report: slice }, words).map(({ title }) => title);
    };
    assert.deepEqual([titles(100, 1), titles(200, 3), titles(99, 0), titles(0, 0)],
        [['clicks.quiet(Gear)'], ['clicks.quiet.least(Gear)'], ['clicks.quiet.least(Gear)'], []]);
    assert.deepEqual(hintsOf({ ...grounds, report: report(counted, links.slice(0, 1), 30, 'all') }, words), []);
});

it('beside its clicks stands where it could go, and who lacks the room it takes', () => {
    const text = (changes: object) => hintsOf({ ...grounds, ...changes }, words)[0]?.text;
    const short = [bar(3, 10, ['A', 'B'])];
    assert.equal(text({}), 'clicks.quiet.days.one(1|30)');
    assert.equal(text({ bars: short }), 'clicks.quiet.days.one(1|30) clicks.quiet.short(Polski)');
    assert.equal(text({ ideas: [move] }), 'clicks.quiet.days.one(1|30) clicks.quiet.into(About)');
    assert.equal(text({ bars: short, ideas: [add, move] }), 'clicks.quiet.days.one(1|30) clicks.quiet.frees(About|Polski)');
    assert.equal(text({ bars: short, ruler: null }), 'clicks.quiet.days.one(1|30)');
    const estimated = { ...grounds.ruler, missing: new Set(short.map(({ font }) => font)) };
    assert.equal(text({ bars: short, ruler: estimated }), 'clicks.quiet.days.one(1|30) clicks.quiet.short(Polski) bar.estimated');
    assert.equal(text({ ruler: estimated }), 'clicks.quiet.days.one(1|30)', 'a bar with room for all says no figure');
    assert.equal(text({ report: { ...month, days: month.days.slice(-1) } }), 'clicks.quiet.day.one(1|on 03-28)');
});

it('the strongest suggestion is told once: one that is said beside the least used item is not said again', () => {
    const second = (ideas: readonly (typeof move)[]) => hintsOf({ ...grounds, ideas }, words).slice(1);
    assert.deepEqual(second([move, add]), [{ title: 'Add Straps', text: '184 searches.' }]);
    assert.deepEqual(second([add, add]), [{ title: 'Add Straps', text: '184 searches.' }]);
    assert.deepEqual(second([move]), []);
});
