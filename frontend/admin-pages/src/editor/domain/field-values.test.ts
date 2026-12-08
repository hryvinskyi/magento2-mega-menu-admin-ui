/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a value typed into a form may be before it is handed to the model: a title per store view, a number inside its
 * limits, a text inside its length, and whether a value of any field type is whole enough to be written.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import {
    isComplete,
    isStoreViewCode,
    readNumber,
    textProblem,
    titleCodes,
    titleOf,
    withTitle,
} from './field-values.ts';
import type { FieldDescription, FieldType } from './kind-descriptions.ts';
import type { StoredValue } from './stored-values.ts';

const field = (type: FieldType, more: Partial<FieldDescription> = {}): FieldDescription => ({
    name: 'x',
    label: 'x',
    type,
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
    ...more,
});

describe('the title of a part, one store view at a time', () => {
    it('sets the title of one store view and carries every other entry as it was', () => {
        assert.deepEqual(withTitle({ '*': 'Bags', de: 'Taschen' }, 'de', 'Taschen und mehr'), {
            '*': 'Bags',
            de: 'Taschen und mehr',
        });
    });

    it('starts the titles of a part that has none', () => {
        assert.deepEqual(withTitle(undefined, '*', 'Bags'), { '*': 'Bags' });
    });

    it('takes a store view back to the fallback when its text is emptied, leaving the others', () => {
        assert.deepEqual(withTitle({ '*': 'Bags', de: 'Taschen' }, 'de', ''), { '*': 'Bags' });
    });

    it('leaves a part with no title at all when the last one is emptied', () => {
        assert.deepEqual(withTitle({ '*': 'Bags' }, '*', ''), {});
    });

    it('reads the title and the store views that hold one', () => {
        const held: StoredValue = { '*': 'Bags', de: 'Taschen' };

        assert.deepEqual(titleCodes(held), ['*', 'de']);
        assert.equal(titleOf(held, 'de'), 'Taschen');
        assert.equal(titleOf(held, 'fr'), '', 'a store view with no title reads as empty');
    });
});

describe('a store view code, as the engine accepts it for a title', () => {
    const rows: readonly (readonly [string, boolean, string])[] = [
        ['de_ch2', true, 'letters, digits and underscores, led by a letter'],
        ['2de', false, 'a digit may not lead it'],
        ['de-ch', false, 'only letters, digits and underscores stand in it'],
    ];

    for (const [code, accepted, why] of rows) {
        it(`${accepted ? 'accepts' : 'refuses'} ${code}: ${why}`, () => {
            assert.equal(isStoreViewCode(code), accepted);
        });
    }
});

describe('a whole number typed into a field', () => {
    const limited = field('number', { minimum: 2, maximum: 12, required: true });
    const rows: readonly (readonly [string, FieldDescription, string])[] = [
        ['1', limited, 'editor.form.problem.belowMinimum'],
        ['13', limited, 'editor.form.problem.aboveMaximum'],
        ['2.5', limited, 'editor.form.problem.notNumber'],
        ['', limited, 'editor.form.problem.required'],
    ];

    for (const [typed, described, problem] of rows) {
        it(`refuses "${typed}" with ${problem}`, () => {
            const read = readNumber(described, typed);

            assert.equal(read.ok, false);
            assert.equal(read.ok ? null : read.problem?.key, problem);
        });
    }

    it('takes both ends of the range', () => {
        assert.deepEqual(readNumber(limited, '2'), { ok: true, value: 2 });
        assert.deepEqual(readNumber(limited, '12'), { ok: true, value: 12 });
    });

    it('has nothing to write, and nothing to complain of, for an empty optional number', () => {
        assert.deepEqual(readNumber(field('number'), ''), { ok: false, problem: null });
    });
});

describe('a text typed into a field', () => {
    it('is needed when the field is required', () => {
        assert.equal(textProblem(field('text', { required: true }), '')?.key, 'editor.form.problem.required');
    });

    it('is too long past the length the field gives, and fine at it', () => {
        const limited = field('text', { maxLength: 40 });

        assert.equal(textProblem(limited, 'x'.repeat(41))?.key, 'editor.form.problem.tooLong');
        assert.equal(textProblem(limited, 'x'.repeat(40)), null);
    });

    it('may be empty when the field is optional', () => {
        assert.equal(textProblem(field('text'), ''), null);
    });
});

describe('whether a value is whole enough to be written, for each type of field', () => {
    const descriptions = editorDescriptions();
    const catKind = field('reference', { referenceKinds: ['cat', 'none'], required: true });
    const withCat = field('record', {
        fields: [
            field('text', { name: 'file', required: true }),
            field('number', { name: 'size', minimum: 1 }),
        ],
    });
    const rows: readonly (readonly [string, FieldDescription, StoredValue | undefined, boolean])[] = [
        ['text, required and empty', field('text', { required: true }), '', false],
        ['text, filled', field('text', { required: true }), 'a', true],
        ['flag, not a flag', field('flag'), 'yes', false],
        ['flag', field('flag'), true, true],
        ['number, below its minimum', field('number', { minimum: 2 }), 1, false],
        ['number', field('number', { minimum: 2 }), 2, true],
        ['choice, one it does not offer', field('choice', { choices: [{ value: 'pos', label: 'pos' }] }), 'name', false],
        ['choice', field('choice', { choices: [{ value: 'pos', label: 'pos' }] }), 'pos', true],
        ['titles, not an object', field('titles'), 'Bags', false],
        ['titles', field('titles'), {}, true],
        ['reference, with the id its kind needs left out', catKind, { k: 'cat' }, false],
        ['reference, of a kind the field does not accept', catKind, { k: 'cms', id: 'a' }, false],
        ['reference, of a kind that needs nothing more', catKind, { k: 'none' }, true],
        ['reference', catKind, { k: 'cat', id: 5 }, true],
        ['rule, whatever it holds, is carried', field('rule'), { all: [] }, true],
        ['screens, whatever they hold, are carried', field('screens'), { m: { s: true } }, true],
        ['widths, whatever they hold, are carried', field('widths'), { m: { s: 6 } }, true],
        ['record, with a required field left out', withCat, { size: 2 }, false],
        ['record', withCat, { file: 'a.jpg' }, true],
        [
            'records, with an entry whose key is left out',
            field('records', { keyField: 'cat', fields: [field('reference', { name: 'cat', required: true, referenceKinds: ['cat'] })] }),
            [{ hide: true }],
            false,
        ],
        [
            'records',
            field('records', { keyField: 'cat', fields: [field('reference', { name: 'cat', required: true, referenceKinds: ['cat'] })] }),
            [{ cat: { k: 'cat', id: 4 } }],
            true,
        ],
        ['an absent value of a required field', field('text', { required: true }), undefined, false],
        ['an absent value of an optional field', field('text'), undefined, true],
    ];

    for (const [name, described, value, whole] of rows) {
        it(`${whole ? 'is whole' : 'is not whole'}: ${name}`, () => {
            assert.equal(isComplete(descriptions, described, value), whole);
        });
    }
});
