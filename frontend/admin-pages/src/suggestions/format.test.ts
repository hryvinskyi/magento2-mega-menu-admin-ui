/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { momentOf } from './format.ts';

it('a stored moment is read in the time zone of the shop and written the way the admin’s language does', () => {
    assert.deepEqual([
        momentOf('2026-11-18 02:20:00', 'en_GB', 'Europe/Berlin'),
        momentOf('2026-11-17 23:30:00', 'de_DE', 'Europe/Berlin'),
        momentOf('2026-11-18 02:20:00', 'en_US', 'Europe/Berlin')?.replaceAll('\u202f', ' '),
        momentOf(null, 'en_GB', 'Europe/Berlin'),
        momentOf('never', 'en_GB', 'Europe/Berlin'),
    ], ['18 Nov, 03:20', '18. Nov., 00:30', 'Nov 18, 3:20 AM', null, null]);
});
