/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the settings page refuses before it is sent: a start that is not hours and minutes, a delay that is not a whole
 * number of milliseconds up to a second; and the sentence that says how many fields of the section were refused
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { compileFunction } from 'node:vm';

interface Corrections {
    readonly checks: Readonly<Record<'time' | 'delay', (value: string) => boolean>>;
    sentence(refused: readonly string[], prefix: string, sentences: readonly string[]): string;
}

/** The page's module as its loader hands it over: the script runs as a function of a `define`. */
function loaded(): Corrections {
    const file = fileURLToPath(new URL('../../../view/adminhtml/web/js/settings/corrections.js', import.meta.url));
    const defined: Corrections[] = [];
    compileFunction(readFileSync(file, 'utf8'), ['define'])((_: readonly string[], factory: () => Corrections) => {
        defined.push(factory());
    });
    const [corrections] = defined;
    assert.ok(corrections, 'the script defined no module');

    return corrections;
}

const { checks, sentence } = loaded();

describe('a value typed on the settings page', () => {
    const rows: readonly (readonly ['time' | 'delay', string, boolean, string])[] = [
        ['time', '23:59', true, 'the last minute of the day'],
        ['time', '24:00', false, 'an hour the clock does not have'],
        ['time', '03:60', false, 'a minute the clock does not have'],
        ['time', '3:10', false, 'an hour of one digit'],
        ['time', '03:10:00', false, 'a time with seconds'],
        ['time', '', false, 'no time at all'],
        ['delay', '0', true, 'no wait'],
        ['delay', '1000', true, 'the longest wait'],
        ['delay', ' 150 ', true, 'a number with spaces around it, which the server drops'],
        ['delay', '1001', false, 'one over the longest wait'],
        ['delay', '0.15s', false, 'a number with a unit'],
        ['delay', '', false, 'no number at all'],
    ];

    for (const [rule, value, taken, what] of rows) {
        it(`${taken ? 'is taken' : 'is refused'} as a ${rule}: ${what}`, () => {
            assert.equal(checks[rule](value), taken);
        });
    }
});

describe('the sentence over a page that was not saved', () => {
    const said = (...refused: readonly string[]): string => sentence(refused, 'menu_', ['One field.', '2 fields.']);

    it('counts the refused fields of the section and of no other', () => {
        assert.deepEqual(
            [said('menu_a'), said('menu_a', 'other_b', 'menu_c'), said('other_b')],
            ['One field.', '2 fields.', '']
        );
    });
});
