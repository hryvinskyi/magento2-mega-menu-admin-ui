/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A colour typed as a hex value: taken only when it is a # and six hex digits, and kept in lower case, which is the
 * one form the engine stores.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { hexColour } from './hex.ts';

describe('a colour typed as a hex value', () => {
    it('is taken in lower case whatever case it was typed in', () => {
        assert.equal(hexColour('#7A4b1F'), '#7a4b1f');
    });

    const refused: readonly (readonly [string, string])[] = [
        ['five digits', '#7a4b1'],
        ['seven digits', '#7a4b1f0'],
        ['no # before the digits', '7a4b1f'],
        ['a letter that is no hex digit', '#7a4b1g'],
    ];

    for (const [what, typed] of refused) {
        it(`is no colour with ${what}`, () => {
            assert.equal(hexColour(typed), null);
        });
    }
});
