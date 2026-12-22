/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the head of the tree says of the bar: how many entries a visitor finds in it — a group of subcategories
 * counting the categories it brings — and how many of its parts take their name from the catalogue, because nobody
 * typed one.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { barSummary } from './bar-summary.ts';
import type { Catalogue } from './catalogue-rows.ts';
import type { StoredValue } from './stored-values.ts';

const descriptions = editorDescriptions();

const shop: Catalogue = {
    categories: [
        { id: 3, parentId: 2, level: 1, name: 'Bags', products: 12, active: true, ownName: false, tabEligible: true, included: true },
        { id: 4, parentId: 2, level: 1, name: 'Shoes', products: 8, active: true, ownName: false, tabEligible: true, included: true },
        { id: 5, parentId: 2, level: 1, name: 'Sale', products: 3, active: true, ownName: false, tabEligible: true, included: true },
        { id: 6, parentId: 2, level: 1, name: 'Old', products: 0, active: false, ownName: false, tabEligible: false, included: true },
    ],
    pages: [],
};

const summary = (...kids: readonly StoredValue[]) => barSummary(descriptions, treeOf(storedTree(kids)).parts, null);
const summaryIn = (...kids: readonly StoredValue[]) => barSummary(descriptions, treeOf(storedTree(kids)).parts, shop);

const typed = (id: string, sub = 'none', kids: readonly StoredValue[] = []): StoredValue =>
    ({ id, k: 'item', t: { '*': 'Bags' }, link: { k: 'cat', id: 11 }, sub, kids });
const named = (id: string, link: StoredValue): StoredValue => ({ id, k: 'item', link, sub: 'none' });
const group = (id: string): StoredValue => ({ id, k: 'cats', root: { k: 'root' } });

describe('the parts of the bar', () => {
    it('are counted once each, whatever stands inside them', () => {
        const withDropdown = typed('a', 'drop', [typed('b'), typed('c')]);

        assert.equal(summary(withDropdown, typed('d')).inBar, 2);
    });

    it('are none in an empty bar, which follows nothing', () => {
        assert.deepEqual(summary(), { inBar: 0, following: 0, onlyGroups: false, allFollow: false });
    });
});

describe('a group of subcategories in the bar', () => {
    it('counts the categories it brings, as a visitor finds each of them in the bar', () => {
        assert.equal(summaryIn(group('g'), typed('a')).inBar, 4);
    });

    it('counts none of the categories an item of the bar leads to when it takes only the rest', () => {
        const rest = { id: 'g', k: 'cats', root: { k: 'root' }, rest: true };

        assert.equal(summaryIn(rest, named('a', { k: 'cat', id: 3 })).inBar, 3);
    });

    it('counts as one entry while the catalogue is not known', () => {
        assert.equal(summary(group('g'), typed('a')).inBar, 2);
    });
});

describe('a part that takes its name from the catalogue', () => {
    it('is an item with no title that leads to a category', () => {
        assert.equal(summary(named('a', { k: 'cat', id: 11 })).following, 1);
    });

    it('is an item with no title that leads to a page of the shop', () => {
        assert.equal(summary(named('a', { k: 'cms', id: 'about' })).following, 1);
    });

    it('is a group of subcategories, which the catalogue fills in', () => {
        assert.equal(summary(group('g')).following, 1);
    });

    it('is not an item somebody titled', () => {
        assert.equal(summary(typed('a')).following, 0);
    });

    it('is not an item with no title that leads to an address, which has no name to follow', () => {
        assert.equal(summary(named('a', { k: 'url', u: '/' })).following, 0);
    });

    it('is an item titled only for another store view than the one the bar is read in', () => {
        const german = { id: 'a', k: 'item', t: { de: 'Taschen' }, link: { k: 'cat', id: 11 }, sub: 'none' };

        assert.equal(barSummary(descriptions, treeOf(storedTree([german])).parts, null, 'fr').following, 1);
        assert.equal(barSummary(descriptions, treeOf(storedTree([german])).parts, null, 'de').following, 0);
    });
});

describe('a bar of which every part takes its name from the catalogue', () => {
    it('is told so, since no title of anybody’s own stands in it', () => {
        assert.equal(summary(group('g'), named('a', { k: 'cat', id: 11 })).allFollow, true);
        assert.equal(summary(group('g'), typed('a')).allFollow, false);
    });
});

describe('a bar of nothing but groups of subcategories', () => {
    it('is the menu the theme shows, written by the module', () => {
        assert.equal(summary(group('g')).onlyGroups, true);
    });

    it('is no such menu once an item stands beside the group', () => {
        assert.equal(summary(group('g'), typed('a')).onlyGroups, false);
    });
});
