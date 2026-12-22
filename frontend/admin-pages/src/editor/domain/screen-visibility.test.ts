/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */


import assert from 'node:assert/strict';
import { it } from 'node:test';
import * as screens from './preview-frame.ts';

it('uses the drawer flag only on Phone and the desktop flag on every bar screen', () => {
    const drawer = { dev: { m: true, d: false } };
    const bar = { dev: { m: false, d: true } };
    assert.ok(screens.shownOn(drawer, 'family', 'phone'));
    assert.ok(!screens.shownOn(drawer, 'family', 'md'));
    assert.ok(screens.shownOn(bar, 'family', 'lg'));
    assert.ok(!screens.shownOn(bar, 'family', 'phone'));
});

it('honours the chosen family’s own hide even when the device is enabled', () => {
    const values = { hide: { family: { phone: true } }, dev: { m: true } };
    assert.ok(!screens.shownOn(values, 'family', 'phone'));
    assert.ok(screens.shownOn(values, 'other', 'phone'));
});
