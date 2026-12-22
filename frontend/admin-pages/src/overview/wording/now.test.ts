/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken as words } from '../../test/spoken.ts';
import { footLine, nowLine } from './now.ts';

const moment = (day: string, time = '00:00') => ({ at: '2026-11-03 08:00:00', date: day.replace(/^\w+ /, ''), day, time });
const quiet = { bar: 0, names: false, under: [], products: false };
const now = {
    kind: 'regular' as const, name: '', number: 14, since: moment('Tue 3 Nov'), until: null, current: true,
    items: 8, links: 64, follow: quiet, preview: 'https://shop.test/preview',
};
const main = { id: 7, name: 'Main menu' };

it('says the version of the page’s menu, the end of a campaign and the name of another menu', () => {
    assert.equal(nowLine(main, now, 7, words), 'overview.now.regular(14|Tue 3 Nov) overview.now.hover');
    assert.equal(nowLine({ id: 9, name: 'Trade menu' }, now, 7, words),
        'overview.now.other(Trade menu|3 Nov) overview.now.hover');
    const campaign = { ...now, kind: 'campaign' as const, name: 'Black Friday', number: null, until: moment('Tue 1 Dec') };
    assert.equal(nowLine(main, campaign, 7, words),
        'overview.now.campaign(Black Friday|Tue 1 Dec|00:00) overview.now.hover');
    assert.equal(nowLine(main, { ...now, preview: null }, 7, words), 'overview.now.regular(14|Tue 3 Nov)');
});

for (const [what, follow, said] of [
    ['nothing', quiet, ''],
    ['names alone', { ...quiet, names: true }, ' overview.follow.names'],
    ['subcategories alone', { ...quiet, under: ['Bags'] }, ' overview.follow.under(Bags)'],
    ['products alone', { ...quiet, products: true }, ' overview.follow.products'],
    ['names and subcategories', { ...quiet, names: true, under: ['Bags'] }, ' overview.follow.namesUnder(Bags)'],
    ['names and products', { ...quiet, names: true, products: true }, ' overview.follow.namesProducts'],
    ['subcategories and products', { ...quiet, under: ['Bags'], products: true }, ' overview.follow.underProducts(Bags)'],
    ['all three', { bar: 0, names: true, under: ['Bags', 'Accessories'], products: true },
        ' overview.follow.namesUnderProducts(Bags+Accessories)'],
    ['one item of the bar', { ...quiet, bar: 1, names: true }, ' overview.follow.some.one(1|overview.word.8|1)'],
    ['three items of the bar', { ...quiet, bar: 3, products: true },
        ' overview.follow.some.other(3|overview.word.8|Overview.word.3)'],
    ['the whole bar', { ...quiet, bar: 8 }, ' overview.follow.all.other(8|overview.word.8)'],
] as const) {
    it('the foot counts the bar and says what follows the catalogue: ' + what, () => {
        assert.equal(footLine({ ...now, follow }, words),
            'overview.foot.count(overview.foot.items.other(8)|overview.foot.links.other(64))' + said);
    });
}
