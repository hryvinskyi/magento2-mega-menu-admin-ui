/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { lookedAgain, modelState } from './review.ts';

it('looking again tells what is new apart from what was waiting before', () => {
    const cases = [
        { waiting: ['a', 'b'], told: { message: 'nothingNew', count: 2 } },
        { waiting: ['b', 'c', 'd'], told: { message: 'found', count: 2 } },
        { waiting: [], told: { message: 'noneFound', count: 0 } },
    ];
    for (const { waiting, told } of cases) {
        assert.deepEqual(lookedAgain(['a', 'b'], waiting.map(id => ({ id }))), told);
    }
});

it('says why no model is asked: none is there, its budget is spent, or the settings do not allow it', () => {
    const ready = { available: true, exhausted: false };
    assert.deepEqual([
        modelState({ ai: true, provider: ready }),
        modelState({ ai: false, provider: ready }),
        modelState({ ai: false, provider: { available: true, exhausted: true } }),
        modelState({ ai: false, provider: { available: false, exhausted: false } }),
    ], ['on', 'off', 'spent', 'missing']);
});
