/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The sections a part's form is printed in: the fields of a kind in the kind's own order, a section opening each time
 * the field's group changes, and a heading only where the form has more than one section to tell apart.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { FieldDescription } from '../domain/kind-descriptions.ts';
import { sectionsOf } from './PartFormSections.ts';

const field = (name: string, group?: string): FieldDescription => ({
    name,
    label: name,
    type: 'text',
    ...(group === undefined ? {} : { group }),
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
});

/** Each section as its heading and the names of its fields. */
const shape = (fields: readonly FieldDescription[]): readonly (readonly [string, readonly string[]])[] =>
    sectionsOf(fields).map((section) => [section.heading, section.fields.map((one) => one.name)]);

describe('the sections of a form', () => {
    it('open where the group changes, each under its own heading, in the order the kind gives its fields', () => {
        assert.deepEqual(
            shape([field('t', 'Title'), field('link', 'Title'), field('hl', 'Emphasis'), field('badge', 'Emphasis')]),
            [['Title', ['t', 'link']], ['Emphasis', ['hl', 'badge']]],
        );
    });

    it('put a field of no group in a section with no heading, which opens the form when the kind starts with one', () => {
        assert.deepEqual(
            shape([field('w'), field('hl', 'Emphasis'), field('badge', '')]),
            [['', ['w']], ['Emphasis', ['hl']], ['', ['badge']]],
        );
    });

    it('do not gather the fields of a group that comes back, which would move them out of the kind\'s order', () => {
        assert.deepEqual(
            shape([field('a', 'One'), field('b', 'Two'), field('c', 'One')]),
            [['One', ['a']], ['Two', ['b']], ['One', ['c']]],
        );
    });

    it('print no heading when the form is one section, since there is nothing to tell it from', () => {
        assert.deepEqual(shape([field('a', 'Links'), field('b', 'Links')]), [['', ['a', 'b']]]);
    });
});
