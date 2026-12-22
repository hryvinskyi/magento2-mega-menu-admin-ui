/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Keeps a failed comparison of page objects short. When an equality assertion fails, Node prints both values in full,
 * and an element reaches its whole document: the text grows until the machine has no memory left. In every test
 * process, a failed comparison that holds an element, an event, a window or anything else of that size names the
 * objects instead. Comparisons of plain data fail with Node's own difference.
 *
 * Importing it changes the assertions of the process, so it is loaded before the test files (`node --import`).
 */
import assert from 'node:assert/strict';
import { inspect, isDeepStrictEqual } from 'node:util';

type Comparison = (...values: Parameters<typeof assert.equal>) => void;

/** More objects than any expected data of a test holds; a value that reaches further is not printed. */
const MOST_OBJECTS = 20_000;

/** The longest text one object is named with. */
const LONGEST_NAME = 200;

const isPageObject = (value: object): boolean =>
    'nodeType' in value || 'currentTarget' in value || 'navigator' in value;

/** Whether a value is, or holds at any depth, a page object, or reaches more objects than a test's data does. */
function isUnprintable(value: unknown): boolean {
    const seen = new Set<unknown>();
    const waiting: unknown[] = [value];
    while (waiting.length > 0) {
        const next = waiting.pop();
        if (typeof next !== 'object' || next === null || seen.has(next)) {
            continue;
        }
        if (isPageObject(next) || seen.size >= MOST_OBJECTS) {
            return true;
        }
        seen.add(next);
        waiting.push(...(next instanceof Map || next instanceof Set ? [...next].flat() : Object.values(next)));
    }

    return false;
}

/** A short name for a value: an element by its markup, a list by its members, another object by its class. */
function nameOf(value: unknown): string {
    if (typeof value !== 'object' || value === null) {
        return inspect(value);
    }
    if (Array.isArray(value)) {
        return `[${value.slice(0, 5).map(nameOf).join(', ')}${value.length > 5 ? `, … ${value.length} in all` : ''}]`;
    }
    const markup: unknown = 'outerHTML' in value ? value.outerHTML : null;

    return typeof markup === 'string' ? markup.slice(0, LONGEST_NAME) : `[${value.constructor?.name ?? 'object'}]`;
}

/** The comparison, with a failure over unprintable values told in their names. */
function named(original: Comparison, holds: (actual: unknown, expected: unknown) => boolean): Comparison {
    return function comparison(...values: Parameters<Comparison>): void {
        const [actual, expected, message] = values;
        if (holds(actual, expected)) {
            return;
        }
        if (!(isUnprintable(actual) || isUnprintable(expected))) {
            original(...values);
            return;
        }
        const names = { actual: nameOf(actual), expected: nameOf(expected) };
        throw new assert.AssertionError({
            ...names,
            message: `${typeof message === 'string' ? message : 'The comparison failed'}\nactual: ${names.actual}\nexpected: ${names.expected}`,
            operator: original.name,
            stackStartFn: comparison,
        });
    };
}

const isOther = (actual: unknown, expected: unknown): boolean => !Object.is(actual, expected);
const isDeeplyOther = (actual: unknown, expected: unknown): boolean => !isDeepStrictEqual(actual, expected);

Object.assign(assert, {
    equal: named(assert.equal, Object.is),
    strictEqual: named(assert.strictEqual, Object.is),
    deepEqual: named(assert.deepEqual, isDeepStrictEqual),
    deepStrictEqual: named(assert.deepStrictEqual, isDeepStrictEqual),
    notEqual: named(assert.notEqual, isOther),
    notStrictEqual: named(assert.notStrictEqual, isOther),
    notDeepEqual: named(assert.notDeepEqual, isDeeplyOther),
    notDeepStrictEqual: named(assert.notDeepStrictEqual, isDeeplyOther),
});
