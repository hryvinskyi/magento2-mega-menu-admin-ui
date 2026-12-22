/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's own design as the island holds it: only what the part sets is stored, so a value that says nothing takes
 * its key out, an object left empty goes with its last value, and a design left empty is no design at all. The list
 * of what a part sets, in words, is the one the tree's mark and the inspector's row print.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    designOf,
    hasOwnDesign,
    ownDesignWords,
    titleChoiceOf,
    valueAt,
    withDesign,
    withTitleChoice,
    withValue,
} from './own-design.ts';

describe('setting one value of a design', () => {
    it('writes the value and leaves every other key as it was', () => {
        assert.deepEqual(withValue({ c: '#111111' }, 'bg', '#222222'), { c: '#111111', bg: '#222222' });
    });

    it('takes the key out for each value that says nothing, and keeps a zero', () => {
        for (const nothing of [undefined, null, '', false]) {
            assert.deepEqual(withValue({ c: '#111111', bg: '#222222' }, 'bg', nothing), { c: '#111111' });
        }
        assert.deepEqual(withValue({}, 'px', 0), { px: 0 });
    });

    it('writes inside an object, and drops the object once its last value goes', () => {
        const heading = withValue({}, 'h.c', '#333333');
        assert.deepEqual(heading, { h: { c: '#333333' } });
        assert.deepEqual(withValue(heading, 'h.fw', 700), { h: { c: '#333333', fw: 700 } });
        assert.deepEqual(withValue(heading, 'h.c', ''), {});
    });

    it('keeps the lower padding beside the sides’ padding the way the engine reads them', () => {
        assert.deepEqual(withValue({ px: 8, py: 8 }, 'px', 16), { px: 16, py: 16 });
        assert.deepEqual(withValue({ px: 8, py: 8 }, 'px', undefined), {});
        assert.deepEqual(withValue({ px: 8 }, 'px', 16), { px: 16 });
    });
});

describe('a design on a part', () => {
    it('is read from the part’s own fields, and is none when the part holds none or holds something else', () => {
        assert.deepEqual(designOf({ ds: { c: '#111111' }, hl: true }), { c: '#111111' });
        assert.deepEqual(designOf({ t: { '*': 'Sale' } }), {});
        assert.deepEqual(designOf({ ds: 'red' }), {});
    });

    it('is written as the part’s field `ds` and taken out of the part once it is empty', () => {
        assert.deepEqual(withDesign({ hl: true }, { r: 999 }), { hl: true, ds: { r: 999 } });
        assert.deepEqual(withDesign({ hl: true, ds: { r: 999 } }, {}), { hl: true });
    });

    it('is read by path, inside an object too', () => {
        assert.equal(valueAt({ h: { c: '#333333' } }, 'h.c'), '#333333');
        assert.equal(valueAt({ h: { c: '#333333' } }, 'h.fw'), undefined);
        assert.equal(valueAt({ c: '#111111' }, 'h.c'), undefined);
    });
});

describe('what a part sets, in words', () => {
    it('is none for a design that sets nothing, and for padding of nothing alone', () => {
        assert.equal(hasOwnDesign({}), false);
        assert.equal(hasOwnDesign({ px: 0 }), false);
    });

    it('is any value that says something, inside an object too', () => {
        assert.equal(hasOwnDesign({ r: 999 }), true);
        assert.equal(hasOwnDesign({ h: { fw: 700 } }), true);
        assert.equal(hasOwnDesign({ h: {} }), false);
    });

    it('names each group once, in the order the mark lists them', () => {
        assert.deepEqual(
            ownDesignWords({
                panel: { bg: '#ffffff' },
                l: { ch: '#aa0000' },
                h: { c: '#bb0000' },
                ic: { k: 'icon', v: 'star' },
                line: true,
                r: 6,
                gap: 8,
                tt: 'caps',
                fw: 600,
                bgh: '#cccccc',
                bg: '#dddddd',
                ch: '#eeeeee',
                c: '#111111',
            }),
            ['colour', 'background', 'type', 'spacing', 'shape', 'icon', 'heading', 'links', 'panel']
        );
    });

    it('names a picture where the design names one, and a padding of nothing beside something that sets the mark', () => {
        assert.deepEqual(ownDesignWords({ ic: { k: 'img', v: 'wysiwyg/a.jpg' }, px: 0 }), ['spacing', 'picture']);
    });

    it('counts each of the sizes of spacing, the sides’ padding and the gap, as spacing', () => {
        for (const key of ['px', 'py', 'gap']) {
            assert.deepEqual(ownDesignWords({ [key]: 4 }), ['spacing']);
        }
    });
});

describe('the title of an item', () => {
    it('follows the data: its own colour when the design holds a colour, the accent when the part is highlighted or the older word is stored, the menu’s otherwise', () => {
        assert.equal(titleChoiceOf({ c: '#111111' }, true), 'own');
        assert.equal(titleChoiceOf({ c: 'accent' }, false), 'accent');
        assert.equal(titleChoiceOf({}, true), 'accent');
        assert.equal(titleChoiceOf({}, false), 'menu');
    });

    it('goes back to the menu’s by taking the colour out and the highlight off', () => {
        assert.deepEqual(withTitleChoice({ c: '#111111', bg: '#222222' }, 'menu', '#333333'), {
            design: { bg: '#222222' },
            highlighted: false,
        });
    });

    it('becomes the accent by taking the colour out, never by writing the word the engine refuses', () => {
        assert.deepEqual(withTitleChoice({ c: 'accent', bg: '#222222' }, 'accent', '#333333'), {
            design: { bg: '#222222' },
            highlighted: true,
        });
    });

    it('becomes its own with the colour it shows now, and leaves the highlight as it is', () => {
        assert.deepEqual(withTitleChoice({ bg: '#222222' }, 'own', '#333333'), {
            design: { bg: '#222222', c: '#333333' },
            highlighted: null,
        });
    });
});
