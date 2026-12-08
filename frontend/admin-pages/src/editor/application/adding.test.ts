/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the drawer that adds to a menu stands: what is being looked for, what has been found so far, and what was
 * added last.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { failureOf } from '@hryvinskyi/admin-ui';
import { addingReducer, openAdding, shownThings, type AddingState } from './adding.ts';
import type { FoundThing } from './ports.ts';

const thing = (name: string): FoundThing =>
    ({ kind: 'cat', label: 'A category', reference: { k: 'cat', id: name.length }, name, path: '' });

const BAGS = thing('Bags');
const SALE = thing('Sale');

const typed = (words: string, state: AddingState = openAdding()): AddingState =>
    addingReducer(state, { type: 'typed', words });

const found = (state: AddingState, things: readonly FoundThing[], more = false): AddingState =>
    addingReducer(addingReducer(state, { type: 'searching' }), { type: 'found', things, more });

describe('what the drawer shows', () => {
    it('is nothing until something is typed', () => {
        assert.deepEqual(shownThings(openAdding()), []);
        assert.ok(openAdding().standing.kind === 'idle');
    });

    it('is what the page that arrived holds', () => {
        const state = found(typed('bag'), [BAGS], true);

        assert.deepEqual(shownThings(state).map((one) => one.name), ['Bags']);
        assert.ok(state.standing.kind === 'found');
    });

    it('grows by a page asked for after the first one', () => {
        const first = found(typed('bag'), [BAGS], true);
        const second = found(addingReducer(first, { type: 'wantsMore' }), [SALE], false);

        assert.deepEqual(shownThings(second).map((one) => one.name), ['Bags', 'Sale']);
        assert.ok(second.page === 2);
    });

    it('starts again from the first page when other words are typed', () => {
        const grown = found(addingReducer(found(typed('bag'), [BAGS], true), { type: 'wantsMore' }), [SALE], false);

        const again = typed('sal', grown);

        assert.deepEqual(shownThings(again), []);
        assert.ok(again.page === 1);
        assert.ok(again.standing.kind === 'idle');
    });

    it('stays on the screen while the next page is on its way', () => {
        const waiting = addingReducer(found(typed('bag'), [BAGS], true), { type: 'searching' });

        assert.deepEqual(shownThings(waiting).map((one) => one.name), ['Bags']);
        assert.ok(waiting.standing.kind === 'searching');
    });

    it('gives way to the failure when the search could not be run', () => {
        const failed = addingReducer(found(typed('bag'), [BAGS], true), {
            type: 'failed',
            failure: failureOf(new Error('no')),
        });

        assert.deepEqual(shownThings(failed), []);
        assert.ok(failed.standing.kind === 'failed');
    });
});

describe('what was added', () => {
    it('is named until something else is added', () => {
        const added = addingReducer(typed('bag'), { type: 'added', name: 'Bags' });

        assert.ok(added.added === 'Bags');
        assert.ok(addingReducer(added, { type: 'added', name: 'Sale' }).added === 'Sale');
    });

    it('is forgotten once other words are typed', () => {
        const added = addingReducer(typed('bag'), { type: 'added', name: 'Bags' });

        assert.ok(typed('sal', added).added === null);
    });
});
