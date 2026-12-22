/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Which customer group a person is offered to look as when a part is hidden from the one they look as: the first group
 * the server's table says sees the part, on the first stretch of days it does.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { firstSeeing, type WhoSeesAnswer } from './view-as-offer.ts';

const TODAY = '2026-12-10';

/** Today, then from the 22nd on. */
const STRETCHES = [
    { from: '2026-12-10', to: '2026-12-21' },
    { from: '2026-12-22', to: null },
] as const;

const answer = (...rows: readonly (readonly [number, string, readonly boolean[]])[]): WhoSeesAnswer => ({
    stretches: STRETCHES,
    rows: rows.map(([groupId, name, shown]) => ({ groupId, name, shown })),
});

describe('the group a hidden part is offered to be seen as', () => {
    it('is the first group that sees it today, with no day to move to', () => {
        const offer = firstSeeing(answer([0, 'NOT LOGGED IN', [false, false]], [2, 'Wholesale', [true, true]]), TODAY);

        assert.deepEqual(offer, { groupId: 2, name: 'Wholesale', day: null });
    });

    it('moves to the first day of the stretch when the first group sees it only from a later one', () => {
        const offer = firstSeeing(answer([1, 'General', [false, true]], [2, 'Wholesale', [true, true]]), TODAY);

        assert.deepEqual(offer, { groupId: 1, name: 'General', day: '2026-12-22' });
    });

    it('is nobody when no group sees it on any stretch', () => {
        assert.equal(firstSeeing(answer([0, 'NOT LOGGED IN', [false, false]]), TODAY), null);
    });
});
