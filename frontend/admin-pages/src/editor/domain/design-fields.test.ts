/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The fields of a part's own design as the kind describes them: which of them show where the part stands and beside
 * what it holds, how a choice of corners reads and is written, how a choice offered in digits is stored, and what a
 * field left empty falls back to in pixels.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    choiceText,
    cornerOf,
    cornerValue,
    fieldShows,
    inheritedPixels,
    siblingOf,
    storedChoice,
} from './design-fields.ts';
import type { FieldCondition, FieldDescription, KindDescription } from './kind-descriptions.ts';

const field = (name: string, shownWhen: readonly FieldCondition[] = [], choices: readonly string[] = []): FieldDescription => ({
    name,
    label: name,
    type: 'choice',
    group: '',
    shownWhen,
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: choices.map((value) => ({ value, label: value })),
    referenceKinds: [],
    fields: [],
    keyField: null,
});

const none = (): undefined => undefined;

describe('when a field of a design shows', () => {
    it('always shows with no condition', () => {
        assert.equal(fieldShows(field('r'), { place: 'column', valueOf: none }), true);
    });

    it('shows where the part stands among the places named, and for every place when none is named', () => {
        const top: FieldCondition = { places: ['top'], field: null, values: [] };
        assert.equal(fieldShows(field('panel', [top]), { place: 'top', valueOf: none }), true);
        assert.equal(fieldShows(field('panel', [top]), { place: 'dropdown', valueOf: none }), false);
        assert.equal(fieldShows(field('panel', [{ places: [], field: null, values: [] }]), { place: 'dropdown', valueOf: none }), true);
    });

    it('shows wherever the part stands when it is not known where that is', () => {
        const top: FieldCondition = { places: ['top'], field: null, values: [] };
        assert.equal(fieldShows(field('panel', [top]), { place: null, valueOf: none }), true);
    });

    it('shows while the field beside it holds one of the values, and not while it holds another or nothing', () => {
        const opensPanel: FieldCondition = { places: [], field: 'sub', values: ['mega', 'tabs'] };
        const holds = (value: string | undefined) => fieldShows(
            field('panel', [opensPanel]),
            { place: 'top', valueOf: (name) => (name === 'sub' ? value : undefined) }
        );
        assert.equal(holds('tabs'), true);
        assert.equal(holds('drop'), false);
        assert.equal(holds(undefined), false);
    });

    it('needs every entry that names the field to hold', () => {
        const entries: readonly FieldCondition[] = [
            { places: ['top'], field: null, values: [] },
            { places: [], field: 'sub', values: ['mega'] },
        ];
        const where = (place: 'top' | 'dropdown', sub: string) => ({ place, valueOf: (name: string) => (name === 'sub' ? sub : undefined) });
        assert.equal(fieldShows(field('panel', entries), where('top', 'mega')), true);
        assert.equal(fieldShows(field('panel', entries), where('dropdown', 'mega')), false);
        assert.equal(fieldShows(field('panel', entries), where('top', 'drop')), false);
    });

    it('reads a number a field holds as the text its choices are offered in', () => {
        const wide: FieldCondition = { places: [], field: 'w', values: ['12'] };
        assert.equal(fieldShows(field('x', [wide]), { place: 'top', valueOf: (name) => (name === 'w' ? 12 : undefined) }), true);
    });
});

describe('the field beside a field of the design', () => {
    const kind: KindDescription = {
        code: 'item',
        label: 'Item',
        fields: [],
        places: ['top'],
        placeOfChildren: null,
        submenuField: 'sub',
        startingValues: { sub: 'none', w: 'full' },
        startingChildren: [],
    };

    it('is the design’s own value first, then the part’s field, then what a new part of the kind starts with', () => {
        const valueOf = siblingOf(kind, { sub: 'mega' }, { k: 'icon' });
        assert.equal(valueOf('k'), 'icon');
        assert.equal(valueOf('sub'), 'mega');
        assert.equal(siblingOf(kind, {}, {})('sub'), 'none');
        assert.equal(siblingOf(kind, {}, {})('nothing'), undefined);
    });
});

describe('the corners of a part', () => {
    const entry = field('r', [], ['6', '999']);
    const box = field('r', [], ['6', '16']);

    it('read as square with no value, soft at the soft value, and round above it', () => {
        assert.equal(cornerOf(entry, undefined), 'square');
        assert.equal(cornerOf(entry, 6), 'soft');
        assert.equal(cornerOf(entry, 999), 'round');
    });

    it('read a box’s value above its round one as round', () => {
        assert.equal(cornerOf(box, 16), 'round');
        assert.equal(cornerOf(box, 24), 'round');
    });

    it('are written as the value the field offers for them: the pill for an item, 16 for a box, nothing for square', () => {
        assert.equal(cornerValue(entry, 'round'), 999);
        assert.equal(cornerValue(box, 'round'), 16);
        assert.equal(cornerValue(box, 'soft'), 6);
        assert.equal(cornerValue(box, 'square'), undefined);
    });
});

describe('a choice offered in digits', () => {
    it('is stored as a number, and a choice offered in letters as the text', () => {
        assert.equal(storedChoice('14'), 14);
        assert.equal(storedChoice('0'), 0);
        assert.equal(storedChoice('caps'), 'caps');
    });

    it('is read back as the text it was offered in', () => {
        assert.equal(choiceText(14), '14');
        assert.equal(choiceText('caps'), 'caps');
        assert.equal(choiceText(undefined), '');
        assert.equal(choiceText(true), '');
    });
});

describe('what an empty size or spacing falls back to', () => {
    const entry = { entry: true, place: 'top', capitals: true, boxed: false } as const;

    it('is the smaller type for a top item with the bar in capitals, and the ordinary one otherwise', () => {
        assert.equal(inheritedPixels('fs', entry), 12.5);
        assert.equal(inheritedPixels('fs', { ...entry, capitals: false }), 14.5);
        assert.equal(inheritedPixels('fs', { ...entry, place: 'dropdown' }), 14.5);
    });

    it('is padding at the sides only once the item has a background', () => {
        assert.equal(inheritedPixels('px', entry), 0);
        assert.equal(inheritedPixels('px', { ...entry, boxed: true }), 12);
        assert.equal(inheritedPixels('px', { ...entry, entry: false, boxed: true }), 0);
    });

    it('is the size of a heading, of links, the gap of a column and what the panel keeps', () => {
        const column = { entry: false, place: 'panel', capitals: true, boxed: false } as const;
        assert.equal(inheritedPixels('h.fs', column), 10.5);
        assert.equal(inheritedPixels('l.fs', column), 15);
        assert.equal(inheritedPixels('gap', column), 30);
        assert.equal(inheritedPixels('panel.px', entry), 40);
        assert.equal(inheritedPixels('panel.gap', entry), 32);
    });

    it('is nothing for a path the menu has no pixels for', () => {
        assert.equal(inheritedPixels('r', entry), 0);
    });
});
