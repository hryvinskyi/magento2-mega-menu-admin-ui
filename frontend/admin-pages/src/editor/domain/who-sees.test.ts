/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The "who sees it" table as the drawer words it: a column for each stretch of days the server cut, named after
 * where it starts and ends, the one holding today marked; and the sentences under it, which say whether anyone sees
 * the part, how many groups do, and what the reader should look at.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { phrase, type Phrase } from '@hryvinskyi/admin-ui';
import type { Stretch, WhoSeesAnswer } from './view-as-offer.ts';
import { footOf, isGuests, tableColumns } from './who-sees.ts';

const day = (ymd: string): string => `<${ymd}>`;

const TODAY = '2026-11-20';

const KNOWN = phrase('editor.rule.who.known');

describe('the columns of the table', () => {
    const rows: readonly (readonly [string, readonly Stretch[], readonly (readonly [Phrase, boolean])[]])[] = [
        // one stretch: the answer does not change with the day, and nothing is shaded
        ['one stretch', [{ from: TODAY, to: null }], [[phrase('editor.rule.who.anyDay'), false]]],
        // the first column runs up to a day, a middle one between two, the last from a day on; today is in the first
        [
            'three stretches',
            [{ from: TODAY, to: '2026-11-30' }, { from: '2026-12-01', to: '2026-12-21' }, { from: '2026-12-22', to: null }],
            [
                [phrase('editor.rule.who.until', '<2026-11-30>'), true],
                [phrase('editor.rule.who.between', '<2026-12-01>', '<2026-12-21>'), false],
                [phrase('editor.rule.who.from', '<2026-12-22>'), false],
            ],
        ],
        // a middle stretch of one day is named by that day alone
        [
            'a middle stretch of one day',
            [{ from: TODAY, to: '2026-11-30' }, { from: '2026-12-01', to: '2026-12-01' }, { from: '2026-12-02', to: null }],
            [
                [phrase('editor.rule.who.until', '<2026-11-30>'), true],
                [phrase('editor.rule.who.day', '<2026-12-01>'), false],
                [phrase('editor.rule.who.from', '<2026-12-02>'), false],
            ],
        ],
    ];

    for (const [what, stretches, columns] of rows) {
        it(`names the columns of ${what}`, () => {
            assert.deepEqual(
                tableColumns(stretches, TODAY, day).map((column) => [column.label, column.today]),
                columns
            );
        });
    }
});

describe('the sentences under the table', () => {
    const table = (...shown: readonly (readonly boolean[])[]): WhoSeesAnswer => ({
        stretches: shown[0]?.length === 2
            ? [{ from: TODAY, to: '2026-11-30' }, { from: '2026-12-01', to: null }]
            : [{ from: TODAY, to: null }],
        rows: shown.map((cells, at) => ({ groupId: at, name: `group ${at}`, shown: cells })),
    });

    const rows: readonly (readonly [string, WhoSeesAnswer | null, boolean, readonly Phrase[]])[] = [
        // a rule where nothing counts is no rule
        ['no rule', null, false, [phrase('editor.rule.who.noRule'), KNOWN]],
        // nobody sees it on any day
        ['nobody', table([false], [false]), false, [phrase('editor.rule.who.nobody'), KNOWN]],
        // nobody sees it, and the rule looks at the page, so it is this page that nobody sees it on
        ['nobody on this page', table([false], [false]), true, [phrase('editor.rule.who.nobodyOnPage'), KNOWN]],
        // a group that sees it on any one stretch is a group that sees it
        [
            'some groups, on days that change, on a page',
            table([true, false], [false, false], [false, true]),
            true,
            [
                phrase('editor.rule.who.seen', 2, 3),
                phrase('editor.rule.who.today', `<${TODAY}>`),
                phrase('editor.rule.who.choosePage'),
                KNOWN,
            ],
        ],
        // one stretch has no shaded column to point at, and a rule not about the page has no page to choose
        ['some groups, any day', table([true], [false]), false, [phrase('editor.rule.who.seen', 1, 2), KNOWN]],
    ];

    for (const [what, answer, aboutPage, sentences] of rows) {
        it(`says who sees it for ${what}`, () => {
            assert.deepEqual(footOf(answer, aboutPage, TODAY, day), sentences);
        });
    }
});

it('tells the guests apart from the groups a visitor signs in to', () => {
    assert.deepEqual([isGuests(0), isGuests(1)], [true, false]);
});
