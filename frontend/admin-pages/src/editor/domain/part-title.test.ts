/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's title as one store view reads it, which is the storefront's own order: the title typed for that store
 * view, else the one typed for every store view; and when a store view that speaks another language than the shop's
 * default has none of its own while the part has one, the part is untranslated there.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import { typedTitleOf, untranslatedIn, wordingOf, type TitleView, type WordedStore } from './part-title.ts';
import type { Part } from './tree.ts';

const descriptions = editorDescriptions();

const item = (t: Part['values'][string]): Part =>
    ({ id: 'i', kind: 'item', values: { t, link: { k: 'none' }, sub: 'none' }, children: [], listsChildren: false });

const GERMAN: TitleView = { code: 'de', defaultWording: false };
const DEFAULT: TitleView = { code: 'en', defaultWording: true };

describe('the title a store view reads', () => {
    it('takes the banner heading over its alternative text, kicker and button, retaining custom title fields', () => {
        const base = descriptions.parts.find((one) => one.code === 'links');
        const title = base?.fields.find((field) => field.type === 'titles');
        assert.ok(base && title);
        const banner = { ...base, code: 'banner', fields: ['alt', 'kicker', 't', 'cta'].map((name) => ({ ...title, name })) };
        const custom = { ...base, code: 'custom', fields: [{ ...title, name: 'caption' }] };
        const kinds = { ...descriptions, parts: [banner, custom] };
        const part = { ...item({}), kind: 'banner', values: {
            alt: { '*': 'A leather bag on a bench' }, kicker: { '*': 'Autumn' },
            t: { '*': 'Back in stock' }, cta: { '*': 'Shop now' },
        } };

        assert.equal(typedTitleOf(kinds, part), 'Back in stock');
        assert.equal(typedTitleOf(kinds, { ...part, kind: 'custom', values: { caption: { '*': 'Details' } } }), 'Details');
    });

    it('is the one typed for it, else the one typed for every store view', () => {
        assert.equal(typedTitleOf(descriptions, item({ '*': 'Bags', de: 'Taschen' }), 'de'), 'Taschen');
        assert.equal(typedTitleOf(descriptions, item({ '*': 'Bags', de: '' }), 'de'), 'Bags');
    });

    it('is none when only another store view has one, so the part is named by what it leads to there', () => {
        assert.equal(typedTitleOf(descriptions, item({ fr: 'Sacs' }), 'de'), null);
    });
});

describe('a part untranslated in a store view', () => {
    const rows: readonly (readonly [string, Part, TitleView, boolean])[] = [
        ['titled for every store view alone, read in another language', item({ '*': 'Bags' }), GERMAN, true],
        ['titled for that store view', item({ '*': 'Bags', de: 'Taschen' }), GERMAN, false],
        ['titled for every store view alone, read in the default language', item({ '*': 'Bags' }), DEFAULT, false],
        ['with no title at all, which takes its name from what it leads to', item({}), GERMAN, false],
    ];

    for (const [what, part, view, untranslated] of rows) {
        it(`is ${untranslated ? '' : 'not '}one when it is ${what}`, () => {
            assert.equal(untranslatedIn(descriptions, part, view), untranslated);
        });
    }

    it('is never a part whose kind keeps no title', () => {
        assert.equal(untranslatedIn(descriptions, { ...item({ '*': 'Bags' }), kind: 'col' }, GERMAN), false);
    });
});

describe('the wording a store view reads titles in', () => {
    const stores: readonly WordedStore[] = [
        { id: 1, code: 'en', name: 'English', locale: 'en_GB', isDefault: true },
        { id: 2, code: 'de', name: 'Deutsch', locale: 'de_DE', isDefault: false },
        { id: 3, code: 'trade', name: 'Trade', locale: 'en_US', isDefault: false },
    ];

    it('is the default one in the shop’s default store view, which types the title every store view falls back to', () => {
        assert.deepEqual(wordingOf(stores, 1), { code: 'en', defaultWording: true, name: 'English', defaultName: 'English' });
    });

    it('is its own in a store view of another language, named beside the default store view', () => {
        assert.deepEqual(wordingOf(stores, 2), { code: 'de', defaultWording: false, name: 'Deutsch', defaultName: 'English' });
    });

    it('is the default one in another store view of the default store view’s language', () => {
        assert.equal(wordingOf(stores, 3).defaultWording, true);
    });
});
