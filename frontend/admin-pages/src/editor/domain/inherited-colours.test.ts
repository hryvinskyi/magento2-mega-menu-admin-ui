/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The colour a field of a part's own design shows while it holds none: what the part inherits from the theme family's
 * header and from the menu's accent, which depends on where the part stands and on what it sets itself.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inheritedColour, type Surface } from './inherited-colours.ts';

const surface: Surface = {
    colours: { ink: '#111111', bar: '#222222', panel: '#333333', soft: '#444444', accent: '#555555' },
    accent: '',
    top: true,
    highlighted: false,
};

describe('the colour an empty field inherits', () => {
    it('is the ink for a title, the bar for the background of a top part and the panel below the bar', () => {
        assert.equal(inheritedColour('c', {}, surface), '#111111');
        assert.equal(inheritedColour('bg', {}, surface), '#222222');
        assert.equal(inheritedColour('bg', {}, { ...surface, top: false }), '#333333');
    });

    it('is, on hover, the part’s own colour, else the accent of a highlighted part, else the ink', () => {
        assert.equal(inheritedColour('ch', { c: '#aa0000' }, surface), '#aa0000');
        assert.equal(inheritedColour('ch', {}, { ...surface, highlighted: true }), '#555555');
        assert.equal(inheritedColour('ch', {}, surface), '#111111');
    });

    it('is the menu’s accent over the theme’s when the menu sets one', () => {
        assert.equal(inheritedColour('ch', {}, { ...surface, highlighted: true, accent: '#2f5d50' }), '#2f5d50');
    });

    it('is, for a background on hover, the part’s own background, else the bar or the panel', () => {
        assert.equal(inheritedColour('bgh', { bg: '#abcdef' }, surface), '#abcdef');
        assert.equal(inheritedColour('bgh', {}, surface), '#222222');
        assert.equal(inheritedColour('bgh', {}, { ...surface, top: false }), '#333333');
    });

    it('is the panel for the panel’s background and a heading’s soft colour', () => {
        assert.equal(inheritedColour('panel.bg', {}, surface), '#333333');
        assert.equal(inheritedColour('h.c', {}, surface), '#444444');
    });

    it('is, for links, the ink, and on hover the links’ own colour else the ink', () => {
        assert.equal(inheritedColour('l.c', {}, surface), '#111111');
        assert.equal(inheritedColour('l.ch', { l: { c: '#00aa00' } }, surface), '#00aa00');
        assert.equal(inheritedColour('l.ch', {}, surface), '#111111');
    });

    it('is nothing for a path with no colour to inherit', () => {
        assert.equal(inheritedColour('nothing', {}, surface), null);
    });
});
