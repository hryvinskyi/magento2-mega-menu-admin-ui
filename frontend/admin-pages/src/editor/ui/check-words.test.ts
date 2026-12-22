/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LOCALE, testPage } from '../../test/editor-harness.tsx';
import type { BarWidth } from '../domain/checks/bar.ts';
import type { Finding } from '../domain/checks/findings.ts';
import type { Part } from '../domain/tree.ts';
import { checkSummary } from './check-words.ts';

const { t, tn, n } = testPage().translator;
const context = {
    t, tn, n, locale: LOCALE,
    facts: {
        customerGroups: [{ id: 0, code: 'Guests' }, { id: 2, code: 'Wholesale' }],
        stores: [{ id: 1, name: 'English', isDefault: true }, { id: 2, name: 'Polski', isDefault: false }, { id: 3, name: 'Deutsch', isDefault: false }],
    },
    routes: { open() {}, design() {}, view() {}, show() {} },
    name: () => 'Travel', sentence: () => '', submenus: 'page',
} as const;

const part = (id: string): Part => ({ id, kind: 'item', values: {}, children: [], listsChildren: false });

describe('the note under an address outside the shop', () => {
    const cases = [
        { outcome: 'dead', status: 404, wrong: true, says: 'answered' },
        { outcome: 'unreachable', status: null, wrong: true, says: 'unreachable' },
        { outcome: 'refused', status: null, wrong: false, says: 'refused' },
    ];
    for (const { outcome, status, wrong, says } of cases) {
        it(`says when it was checked, and ${wrong ? 'that the address is wrong' : 'finds no fault with the address'} when it was ${outcome}`, () => {
            const url = 'https://shop.test/tours';
            const summary = checkSummary(context, [{
                code: 'outside_address', partId: 'travel', tone: 'error',
                facts: { url, outcome, status, checkedAt: { at: '2026-09-10 02:35:00', date: '10 Sep', day: 'Thu 10 Sep', time: '04:35' } },
            }]);
            const note = summary.addressNote('travel', url);
            assert.equal(note?.wrong, wrong);
            assert.ok(note.text.includes('editor.form.' + says) && note.text.includes('10 Sep 04:35'));
        });
    }
});

describe('an address that is wrong or was not checked', () => {
    const outside = 'https://shop.test/tours';
    const path = '/tours';
    const cases: readonly (readonly [string, Finding['facts'], string])[] = [
        ['outside the shop, answers with an error: the night found it', { url: outside, outcome: 'dead' }, t('editor.checks.address')],
        ['is a path of the shop where nothing answers: names the path', { url: path, outcome: 'dead' }, t('editor.checks.path', path)],
        ['outside the shop, with the nightly check switched off: says so', { url: outside, outcome: 'off' }, t('editor.checks.disabled')],
        ['is a path of the shop only a visit can judge, with the nightly check switched off: is left to the person',
            { url: path, outcome: 'off' }, t('editor.checks.unverified')],
        ['is not typed to its end: says the link leads nowhere until it is',
            { url: 'https://', outcome: 'unfinished' }, t('editor.checks.unfinishedNote')],
    ];
    for (const [what, facts, says] of cases) {
        it(what, () => {
            const [row] = checkSummary(context, [{ code: 'outside_address', partId: 'travel', tone: 'error', facts }]).rows;
            assert.equal(row?.description, says);
        });
    }
});

describe('the marks the checks put on the parts of the tree', () => {
    const marksOf = (finding: Pick<Finding, 'code' | 'tone' | 'facts'>) =>
        checkSummary(context, [{ ...finding, partId: 'travel' }]).marking(part('travel')).map(mark => [mark.icon, mark.label]);

    const marked: readonly (readonly [string, Pick<Finding, 'code' | 'tone' | 'facts'>, string, string])[] = [
        ['an address that answers with an error', { code: 'outside_address', tone: 'error', facts: { outcome: 'dead' } }, 'error', 'dead'],
        ['an address that does not answer', { code: 'outside_address', tone: 'error', facts: { outcome: 'unreachable' } }, 'error', 'silent'],
        ['an address that is not typed to its end', { code: 'outside_address', tone: 'error', facts: { outcome: 'unfinished' } },
            'error', 'unfinished'],
        ['a page that is switched off', { code: 'switched_off', tone: 'warn', facts: { kind: 'cms' } }, 'warning', 'offPage'],
        ['a category that is switched off', { code: 'switched_off', tone: 'warn', facts: { kind: 'cat' } }, 'warning', 'offCategory'],
        ['a category without products', { code: 'without_products', tone: 'warn', facts: {} }, 'warning', 'withoutProducts'],
        ['a banner with no alternative text', { code: 'picture_without_alt', tone: 'error', facts: {} }, 'error', 'alt'],
    ];
    for (const [what, finding, icon, label] of marked) {
        it(`name the fault of ${what} in words of their own`, () => {
            assert.deepEqual(marksOf(finding), [[icon, t('editor.tree.mark.' + label)]]);
        });
    }

    it('leave a part alone whose finding is about the menu as a whole', () => {
        assert.deepEqual(marksOf({ code: 'picture_weight', tone: 'warn', facts: { kb: 300, pictures: 2 } }), []);
    });
});

describe('the weight of the heaviest panel', () => {
    type Per = NonNullable<Finding['facts']['per']>;
    const row = (per: Per, submenus: 'page' | 'needed' = 'page', links: Pick<Finding['facts'], 'links'> = { links: 36 }) =>
        checkSummary({ ...context, submenus }, [
            { code: 'picture_weight', tone: 'ok', partId: 'travel', facts: { kb: 180, pictures: 2, per, ...links } },
        ]).rows[0];

    const titles: readonly (readonly [Per, string, string])[] = [
        ['panel', 'when it opens', 'editor.checks.weight'],
        ['tab', 'for each tab', 'editor.checks.weightTab'],
        ['page', 'with every page', 'editor.checks.weightPage'],
    ];
    for (const [per, when, title] of titles) {
        it(`counts the pictures asked for ${when}`, () => {
            assert.equal(row(per)?.title, tn(title, 2, 'Travel', 180));
        });
    }

    const start = tn('editor.checks.linksStart', 36);
    const later = tn('editor.checks.linksNeeded', 36);
    const cases: readonly (readonly [string, Per, 'page' | 'needed', string, string])[] = [
        ['a panel written with the page', 'panel', 'page', 'editor.checks.lazy', start],
        ['a panel of tabs, which open one at a time', 'tab', 'page', 'editor.checks.lazyTabs', start],
        ['pictures the menu loads with the page', 'page', 'page', 'editor.checks.eager', start],
        ['a panel fetched when it is first needed', 'panel', 'needed', 'editor.checks.lazy', later],
        ['pictures that come with a panel fetched when it is first needed', 'page', 'needed', 'editor.checks.eagerNeeded', later],
    ];
    for (const [what, per, submenus, loading, links] of cases) {
        it(`says when the pictures and the links of ${what} reach the visitor`, () => {
            assert.equal(row(per, submenus)?.description, `${t(loading)} ${links}`);
        });
    }

    it('says nothing of links while their number is not known', () => {
        assert.equal(row('panel', 'page', {})?.description, t('editor.checks.lazy'));
    });
});

describe('the room of the bar', () => {
    const width = (storeId: number, group: number, wide: number, items: number): BarWidth => ({
        storeId, group, width: wide, items, room: 1000, wraps: wide > 1000,
        first: { name: 'l', width: 1024 },
    });
    const described = (widths: readonly BarWidth[], worst: BarWidth): string => checkSummary(context, [
        { code: 'bar', tone: worst.wraps ? 'warn' : 'ok', partId: null, facts: { widths, worst } },
    ]).rows[0]?.description ?? '';

    it('names the customer group whose longer bar is the one that wraps, and how many more items it has', () => {
        const worst = width(2, 2, 1100, 7);
        const says = described([width(2, 0, 1050, 6), worst, width(3, 0, 1020, 6)], worst);

        assert.ok(says.includes(t('editor.checks.need', 'Deutsch', n(1020))));
        assert.ok(says.includes(tn('editor.checks.needGroup', 1, 'Polski', n(1100), 'Wholesale')));
    });

    it('names no group when a visitor who is not signed in has as long a bar', () => {
        const worst = width(2, 0, 1100, 7);
        const says = described([worst, width(2, 2, 1100, 7)], worst);

        assert.ok(says.includes(t('editor.checks.need', 'Polski', n(1100))));
        assert.ok(!says.includes('editor.checks.needGroup'));
    });

    it('names the longest bar of several store views when all of them fit, and only the width when there is one', () => {
        const worst = width(2, 0, 900, 7);

        assert.equal(described([width(1, 0, 700, 7), worst], worst), t('editor.checks.fitLongest', 1024, 1000, 'Polski'));
        assert.equal(described([worst], worst), t('editor.checks.fitOnly', 1024, 1000, 900));
    });
});
