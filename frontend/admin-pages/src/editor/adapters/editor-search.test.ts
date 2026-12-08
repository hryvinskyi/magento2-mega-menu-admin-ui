/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the search answered, read before the screen is given it: every match is a kind, the reference that links to
 * it, its name and what tells it apart, and an answer that does not hold stops the read instead of reaching a
 * drawer half-read.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isContractError } from '@hryvinskyi/admin-ui';
import { parseFoundPage } from './editor-search.ts';

const page = (matches: readonly unknown[], more = false): unknown => ({ matches, more });

const match = (fields: Record<string, unknown> = {}): unknown => ({
    kind: 'cat',
    label: 'A category',
    reference: { k: 'cat', id: 12 },
    name: 'Bags',
    path: 'Women',
    ...fields,
});

/** The place of the member that stopped the read; null when nothing did. */
function faultOf(answer: unknown): string | null {
    try {
        parseFoundPage(answer, '$');
    } catch (error) {
        return isContractError(error) ? error.path : String(error);
    }

    return null;
}

describe('a page of matches', () => {
    it('is read as the things a menu could link to, with whether more follow', () => {
        const read = parseFoundPage(page([match()], true), '$');

        assert.deepEqual(read, {
            things: [{
                kind: 'cat',
                label: 'A category',
                reference: { k: 'cat', id: 12 },
                name: 'Bags',
                path: 'Women',
            }],
            more: true,
        });
    });

    it('may hold nothing at all', () => {
        assert.deepEqual(parseFoundPage(page([]), '$'), { things: [], more: false });
    });
});

describe('an answer that does not hold', () => {
    it('stops the read at the member that is wrong', () => {
        assert.strictEqual(faultOf(page([match({ kind: 42 })])), '$["matches"][0]["kind"]');
        assert.strictEqual(faultOf(page([match({ reference: 'cat/12' })])), '$["matches"][0]["reference"]');
        assert.strictEqual(faultOf({ matches: [match()] }), '$["more"]');
    });
});
