/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { dayWords } from './day-words.ts';

const TODAY = '2026-12-22';

for (const [what, said, expected] of [
    ['is written day first in English, whichever English the admin speaks', dayWords('en_US', TODAY)('2026-12-10'), '10 Dec'],
    ['is written as the admin\'s language writes it', dayWords('de_DE', TODAY)('2026-12-10'), '10. Dez.'],
    ['says its weekday where it is asked for', dayWords('en_GB', TODAY, true)('2026-12-10'), 'Thu 10 Dec'],
    ['of the next year says its year', dayWords('en_GB', TODAY)('2027-01-01'), '1 Jan 2027'],
    ['of the last year says its year, with its weekday', dayWords('en_GB', TODAY, true)('2025-12-31'), 'Wed 31 Dec 2025'],
    ['the calendar does not have says nothing', dayWords('en_GB', TODAY)('soon'), ''],
] as const) {
    it('a day ' + what, () => {
        assert.equal(said, expected);
    });
}
