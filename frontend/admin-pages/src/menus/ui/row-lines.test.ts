/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentence the page says for each code the document gives a moment, with the values that code carries: what is
 * live of a menu, what comes next for it, what a store view shows in its place, and a switch coming up in the side
 * column. One row per code: each code was given its sentence on purpose.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { menusTranslator } from '../../test/menus-harness.tsx';
import type { LiveFact, NextFact, ServedStore, StoreNote, Upcoming } from '../domain/model.ts';
import { checksLine, liveLine, nextLine, noteLine, upcomingLine } from './row-lines.ts';

const words = menusTranslator();
const STORES: readonly ServedStore[] = [
    { id: 1, name: 'English', theme: 'Linen-based' },
    { id: 3, name: 'Polski', theme: 'Slate-based' },
];

describe('what is live of a menu', () => {
    const rows: readonly (readonly [LiveFact, string])[] = [
        [{ code: 'never', name: '', date: '' }, 'menus.line.never %1 %2 %3'],
        [{ code: 'since', name: '', date: '3 Nov' }, 'menus.line.since 3 Nov %2 %3'],
        [{ code: 'regular', name: '', date: '3 Nov' }, 'menus.line.regular 3 Nov %2 %3'],
        [{ code: 'campaign', name: 'Black Friday', date: '27 Nov' }, 'menus.line.campaign Black Friday 27 Nov %3'],
    ];
    for (const [fact, sentence] of rows) {
        it(`says ${fact.code} as ${sentence}`, () => {
            assert.equal(liveLine(fact, words), sentence);
        });
    }
});

describe('what comes next for a menu', () => {
    const moment = (code: NextFact['code'], name = ''): NextFact => ({ code, name, day: 'Fri 27 Nov', time: '00:00' });
    const still = (code: NextFact['code']): NextFact => ({ code, name: '', day: '', time: '' });
    const rows: readonly (readonly [NextFact, string])[] = [
        [moment('takesOver', 'Black Friday'), 'menus.line.takesOver Black Friday Fri 27 Nov 00:00'],
        [moment('ends', 'Black Friday'), 'menus.line.ends Black Friday Fri 27 Nov 00:00'],
        [moment('resumes', 'Winter'), 'menus.line.resumes Winter Fri 27 Nov 00:00'],
        [moment('regular'), 'menus.line.back Fri 27 Nov 00:00 %3'],
        [moment('version', 'Regular menu'), 'menus.line.version Fri 27 Nov 00:00 %3'],
        [moment('base', 'Winter'), 'menus.line.base Winter Fri 27 Nov 00:00'],
        [moment('first'), 'menus.line.first Fri 27 Nov 00:00 %3'],
        [still('nothing'), 'menus.line.nothing %1 %2 %3'],
        [still('willTakeOver'), 'menus.line.willTakeOver English and Polski %2 %3'],
        [still('notPlacedYet'), 'menus.line.notPlacedYet %1 %2 %3'],
        [still('notPlaced'), 'menus.line.notPlaced %1 %2 %3'],
    ];
    for (const [fact, sentence] of rows) {
        it(`says ${fact.code} as ${sentence}`, () => {
            assert.equal(nextLine(fact, STORES, words), sentence);
        });
    }
});

describe('what a store view shows in place of a published menu', () => {
    const note = (code: StoreNote['code'], fields: Partial<StoreNote> = {}): StoreNote =>
        ({ code, name: '', date: '', stores: [], ...fields });
    const rows: readonly (readonly [string, StoreNote, string])[] = [
        ['published', note('published', { date: '3 Nov' }), 'menus.note.published 3 Nov %2 %3'],
        ['campaign', note('campaign', { name: 'Winter', date: '3 Nov' }), 'menus.note.campaign Winter 3 Nov %3'],
        ['shown in one store view', note('shown', { name: 'Summer menu', stores: ['English'] }), 'menus.note.shown.one 1 English Summer menu'],
        [
            'shown in two store views',
            note('shown', { name: 'Summer menu', stores: ['English', 'Deutsch'] }),
            'menus.note.shown.other 2 English and Deutsch Summer menu',
        ],
        ['theme', note('theme', { stores: ['English'] }), 'menus.note.theme.one 1 English %3'],
        ['off', note('off', { stores: ['English', 'Deutsch'] }), 'menus.note.off English and Deutsch %2 %3'],
        ['closed', note('closed', { stores: ['English', 'Deutsch'] }), 'menus.note.closed.other 2 English and Deutsch %3'],
        ['nowhere', note('nowhere'), 'menus.note.nowhere %1 %2 %3'],
        ['waitingCampaign', note('waitingCampaign', { name: 'Winter', date: '3 Nov' }), 'menus.note.waitingCampaign Winter 3 Nov %3'],
        ['waitingRegular', note('waitingRegular', { date: '3 Nov' }), 'menus.note.waitingRegular 3 Nov %2 %3'],
    ];
    for (const [what, fact, sentence] of rows) {
        it(`says ${what} as ${sentence}`, () => {
            assert.equal(noteLine(fact, words), sentence);
        });
    }
});

describe('what the checks of a draft found', () => {
    it('is told as links that fail the check when they are all it found, and as checks to look at otherwise', () => {
        assert.equal(checksLine({ count: 2, links: 2 }, words), 'menus.row.links.other 2 %2 %3');
        assert.equal(checksLine({ count: 3, links: 2 }, words), 'menus.row.checks.other 3 %2 %3');
    });
});

describe('a switch coming up', () => {
    const entry = (code: Upcoming['code'], name: string, follows = false): Upcoming =>
        ({ menu: { id: 1, name: 'Main menu' }, code, name, day: 'Fri 27 Nov', time: '00:00', follows });
    const rows: readonly (readonly [Upcoming, string])[] = [
        [entry('takesOver', 'Black Friday'), 'menus.upcoming.takesOver Black Friday Main menu 00:00'],
        [entry('takesOver', 'Christmas gifting', true), 'menus.upcoming.takesOver.follows Christmas gifting 00:00 %3'],
        [entry('ends', 'Black Friday'), 'menus.upcoming.ends Black Friday Main menu 00:00'],
        [entry('resumes', 'Winter'), 'menus.upcoming.resumes Winter Main menu 00:00'],
        [entry('regular', ''), 'menus.upcoming.back Main menu 00:00 %3'],
        [entry('regular', '', true), 'menus.upcoming.back.follows 00:00 %2 %3'],
        [entry('version', 'Regular menu'), 'menus.upcoming.version Main menu 00:00 %3'],
        [entry('base', 'Winter'), 'menus.upcoming.base Winter Main menu 00:00'],
        [entry('first', ''), 'menus.upcoming.first Main menu 00:00 %3'],
    ];
    for (const [switchAhead, sentence] of rows) {
        it(`says ${switchAhead.code}${switchAhead.follows ? ' under a campaign of the same menu' : ''} as ${sentence}`, () => {
            assert.equal(upcomingLine(switchAhead, words), sentence);
        });
    }
});
