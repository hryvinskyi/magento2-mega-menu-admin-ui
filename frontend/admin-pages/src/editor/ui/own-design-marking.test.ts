/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part says of its own design in words: the list the tree's mark, the inspector's row and the end of the
 * design's form print, each word worded by the page's phrases and joined with commas; and the mark that says a part
 * has one.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ownDesignList, ownDesignMarking } from './own-design-marking.ts';
import type { Part } from '../domain/tree.ts';

/** A translator that words a phrase as its key, then the parameters it was given. */
const t = (key: string, ...params: readonly (string | number)[]): string => [key, ...params].join('|');

const part = (ds?: Part['values'][string]): Part => ({
    id: 'p',
    kind: 'item',
    values: ds === undefined ? {} : { ds },
    children: [],
    listsChildren: false,
});

describe('the list of what a part sets', () => {
    it('joins the words the page ships for each group, in the order the groups come', () => {
        assert.equal(
            ownDesignList(t, { bg: '#ffffff', c: '#000000', px: 0, r: 6 }),
            'editor.partDesign.word.colour, editor.partDesign.word.background, editor.partDesign.word.spacing, editor.partDesign.word.shape'
        );
    });
});

describe('the mark of a part with a design of its own', () => {
    it('is one outlined accent mark that says what the part sets', () => {
        assert.deepEqual(ownDesignMarking(t)(part({ bg: '#ffffff' })), [{
            icon: 'palette',
            tone: 'accent',
            label: 'editor.partDesign.mark|editor.partDesign.word.background',
        }]);
    });

    it('is nothing for a part with no design, and for one that sets nothing but a padding of nothing', () => {
        assert.deepEqual(ownDesignMarking(t)(part()), []);
        assert.deepEqual(ownDesignMarking(t)(part({ px: 0 })), []);
    });
});
