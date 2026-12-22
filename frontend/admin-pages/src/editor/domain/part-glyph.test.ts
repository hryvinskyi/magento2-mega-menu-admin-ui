/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The glyph a row of the tree draws for a part: an item by what it leads to, any other part by its kind's own glyph,
 * and the glyph in the accent's tone for a kind whose parts the shop fills in by itself.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import type { Descriptions } from './kind-descriptions.ts';
import { partGlyph } from './part-glyph.ts';
import type { StoredObject } from './stored-values.ts';
import type { Part } from './tree.ts';

/** The shop's kinds, each with the glyph the engine names for it. */
const withGlyphs = (glyphs: Readonly<Record<string, string>>): Descriptions => {
    const kinds = editorDescriptions();

    return { ...kinds, parts: kinds.parts.map((kind) => ({ ...kind, icon: glyphs[kind.code] ?? '' })) };
};

const descriptions = withGlyphs({ item: 'label', col: 'view_column', cats: 'sync', links: 'list' });

const part = (kind: string, values: StoredObject = {}): Part => ({ id: 'p', kind, values, children: [], listsChildren: false });

describe('the glyph of an item', () => {
    const cases: readonly { readonly leads: string; readonly link: StoredObject; readonly glyph: string }[] = [
        { leads: 'a category', link: { k: 'cat', id: 11 }, glyph: 'folder' },
        { leads: 'a page of the shop', link: { k: 'cms', id: 'about' }, glyph: 'article' },
        { leads: 'an address', link: { k: 'url', u: '/' }, glyph: 'link' },
        { leads: 'nothing', link: { k: 'none' }, glyph: 'label' },
    ];

    for (const one of cases) {
        it(`is the glyph of what it leads to when it leads to ${one.leads}`, () => {
            assert.equal(partGlyph(descriptions, part('item', { link: one.link })).name, one.glyph);
        });
    }

    it('is its kind\'s own glyph when it leads to a kind of thing this screen has no glyph for', () => {
        assert.equal(partGlyph(descriptions, part('item', { link: { k: 'root' } })).name, 'label');
    });
});

describe('the glyph of any other part', () => {
    it('is its kind\'s own glyph', () => {
        assert.equal(partGlyph(descriptions, part('col')).name, 'view_column');
    });

    it('is nothing for a kind the shop describes as nothing', () => {
        assert.equal(partGlyph(descriptions, part('stars')).name, '');
    });

    it('is not taken from the thing a part shows without leading by it', () => {
        assert.equal(partGlyph(descriptions, part('links', { link: { k: 'cat', id: 11 } })).name, 'list');
    });
});

describe('the tone of a glyph', () => {
    it('is the accent for a group of subcategories, whose rows the shop fills in', () => {
        assert.equal(partGlyph(descriptions, part('cats', { root: { k: 'root' } })).accent, true);
    });

    it('is the ink for an item, whatever it leads to', () => {
        assert.equal(partGlyph(descriptions, part('item', { link: { k: 'cat', id: 11 } })).accent, false);
    });
});
