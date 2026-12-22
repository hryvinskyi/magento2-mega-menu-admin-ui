/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Design of a menu as the island holds it: the stored form the engine reads, every key of it, so what no
 * control of the screen shows travels back from a save exactly as it arrived. Where the bar starts is kept per theme
 * family; a family that chooses nothing uses its own switch point, which is stored by leaving the family out.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    barFromOf,
    DEFAULT_DESIGN,
    parseDesign,
    sameDesign,
    withBarFrom,
    withChoice,
    type MenuDesign,
} from './menu-design.ts';

const stored = {
    align: 'left',
    caps: false,
    from: { standard: 'l', hyva: 'xl' },
    trigger: 'click',
    anim: 'shift',
    mobile: 'accordion',
    images: 'page',
    submenus: 'needed',
    hl: '#2f5d50',
    bottom: true,
};

/** The Design read from `value`; the test fails when it is none. */
function read(value: unknown): MenuDesign {
    const parsed = parseDesign(value, 'design');
    assert.ok(parsed.ok, 'the stored Design reads');

    return parsed.design;
}

const standard = { code: 'standard', barFrom: 'm' };

describe('reading the stored Design', () => {
    it('keeps every key as it was stored', () => {
        assert.deepEqual(read(stored), stored);
    });

    it('takes a key the store has never set as its default', () => {
        assert.deepEqual(read({ align: 'left' }), { ...DEFAULT_DESIGN, align: 'left' });
    });

    it('reads the empty list the server prints for no breakpoint as no breakpoint chosen', () => {
        assert.deepEqual(read({ ...stored, from: [] }).from, {});
    });

    const refused: readonly (readonly [string, unknown, string])[] = [
        ['a choice the Design does not offer', { ...stored, anim: 'spin' }, 'design.anim'],
        ['letters that are no yes or no', { ...stored, caps: 'yes' }, 'design.caps'],
        ['a breakpoint that is no name', { ...stored, from: { standard: 3 } }, 'design.from.standard'],
        ['a key the Design does not have', { ...stored, glow: true }, 'design.glow'],
        ['no object at all', 'center', 'design'],
    ];

    for (const [what, value, path] of refused) {
        it(`refuses ${what}, naming where it stands`, () => {
            assert.deepEqual(parseDesign(value, 'design'), { ok: false, path });
        });
    }
});

describe('changing one choice of the Design', () => {
    it('leaves what the screen shows no control for, and the other family’s bar, as they were', () => {
        const changed = withChoice(read(stored), 'align', 'center');

        assert.equal(changed.align, 'center');
        assert.equal(changed.submenus, 'needed');
        assert.deepEqual(changed.from, { standard: 'l', hyva: 'xl' });
    });
});

describe('where the bar starts for one theme family', () => {
    it('is the family’s own switch point while the Design chooses none for it', () => {
        assert.equal(barFromOf(DEFAULT_DESIGN, standard), 'm');
    });

    it('is the breakpoint the Design chooses for it', () => {
        assert.equal(barFromOf(read(stored), standard), 'l');
    });

    it('is stored for that family alone', () => {
        assert.deepEqual(withBarFrom(read(stored), standard, 'xl').from, { standard: 'xl', hyva: 'xl' });
    });

    it('is stored as no choice at all once it is the family’s own again', () => {
        assert.deepEqual(withBarFrom(read(stored), standard, 'm').from, { hyva: 'xl' });
    });
});

describe('two Designs', () => {
    it('are the same when every key is', () => {
        assert.equal(sameDesign(read(stored), read({ ...stored, from: { hyva: 'xl', standard: 'l' } })), true);
    });

    it('differ by a breakpoint chosen for one family', () => {
        assert.equal(sameDesign(read(stored), read({ ...stored, from: { standard: 'l' } })), false);
    });

    it('differ by one choice', () => {
        assert.equal(sameDesign(read(stored), withChoice(read(stored), 'bottom', false)), false);
    });
});
