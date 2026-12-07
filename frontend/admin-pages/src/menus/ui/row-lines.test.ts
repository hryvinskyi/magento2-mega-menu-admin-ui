/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sentence the page says for each code the document gives a moment, with the values that code carries: what is
 * live of a menu, what comes next for it, and a switch coming up in the side column. One row per code: each code was
 * given its sentence on purpose.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { menusTranslator } from '../../test/menus-harness.tsx';
import type { LiveFact, NextFact, ServedStore, Upcoming } from '../domain/model.ts';
import { liveLine, nextLine, upcomingLine } from './row-lines.ts';

const words = menusTranslator();
const STORES: readonly ServedStore[] = [
    { id: 1, name: 'English', theme: 'Linen-based' },
    { id: 3, name: 'Polski', theme: 'Slate-based' },
];
const moment = (code: NextFact['code'], name: string, number: number | null): NextFact =>
    ({ code, name, number, day: 'Fri 27 Nov', time: '00:00' });

describe('what is live of a menu', () => {
    const rows: readonly (readonly [LiveFact, string])[] = [
        [{ code: 'never', name: '', date: '' }, 'menus.line.never %1 %2 %3'],
        [{ code: 'since', name: '', date: '3 Nov' }, 'menus.line.since 3 Nov %2 %3'],
        [{ code: 'campaign', name: 'Black Friday', date: '27 Nov' }, 'menus.line.campaign Black Friday 27 Nov %3'],
    ];
    for (const [fact, sentence] of rows) {
        it(`says ${fact.code} as ${sentence}`, () => {
            assert.equal(liveLine(fact, words), sentence);
        });
    }
});

describe('what comes next for a menu', () => {
    const rows: readonly (readonly [NextFact, string])[] = [
        [moment('takesOver', 'Black Friday', null), 'menus.line.takesOver Black Friday Fri 27 Nov 00:00'],
        [moment('ends', 'Black Friday', null), 'menus.line.ends Black Friday Fri 27 Nov 00:00'],
        [moment('version', 'Regular menu', 4), 'menus.line.version 4 Fri 27 Nov 00:00'],
        [{ code: 'nothing', name: '', number: null, day: '', time: '' }, 'menus.line.nothing %1 %2 %3'],
        [{ code: 'willTakeOver', name: '', number: null, day: '', time: '' }, 'menus.line.willTakeOver English and Polski %2 %3'],
        [{ code: 'notPlacedYet', name: '', number: null, day: '', time: '' }, 'menus.line.notPlacedYet %1 %2 %3'],
        [{ code: 'notPlaced', name: '', number: null, day: '', time: '' }, 'menus.line.notPlaced %1 %2 %3'],
    ];
    for (const [fact, sentence] of rows) {
        it(`says ${fact.code} as ${sentence}`, () => {
            assert.equal(nextLine(fact, STORES, words), sentence);
        });
    }
});

describe('a switch coming up', () => {
    const entry = (code: Upcoming['code'], name: string, number: number | null): Upcoming =>
        ({ menu: { id: 1, name: 'Main menu' }, code, name, number, day: 'Fri 27 Nov', time: '00:00' });
    const rows: readonly (readonly [Upcoming, string])[] = [
        [entry('takesOver', 'Black Friday', null), 'menus.upcoming.takesOver Black Friday Main menu 00:00'],
        [entry('ends', 'Black Friday', null), 'menus.upcoming.ends Black Friday Main menu 00:00'],
        [entry('version', 'Regular menu', 4), 'menus.upcoming.version 4 Main menu 00:00'],
    ];
    for (const [switchAhead, sentence] of rows) {
        it(`says ${switchAhead.code} as ${sentence}`, () => {
            assert.equal(upcomingLine(switchAhead, words), sentence);
        });
    }
});
