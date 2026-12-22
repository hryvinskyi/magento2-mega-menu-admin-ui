/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { rememberStore } from './editor-location.ts';

it('a reload after changing stores keeps the current version, route, history state and fragment', () => {
    window.history.replaceState({ tab: 'items' }, '', '/editor?id=7&store=2&version=40#items');
    rememberStore(window, 1);
    assert.equal(window.location.href, 'https://admin.test/editor?id=7&store=1&version=40#items');
    assert.deepEqual(window.history.state, { tab: 'items' });
});
