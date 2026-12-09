/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the head of an entry of a list of records says: the thing the entry is about, which its key field names.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Descriptions, FieldDescription } from '../domain/kind-descriptions.ts';
import { entryHead } from './PartFormEntries.ts';

const field = (name: string, type: FieldDescription['type'], more: Partial<FieldDescription> = {}): FieldDescription => ({
    name,
    label: name,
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

const descriptions: Descriptions = {
    parts: [],
    submenus: [],
    references: [{ code: 'cat', label: 'Category', fields: [field('id', 'number')] }],
};

const records = (keyField: string | null): FieldDescription => field('ov', 'records', {
    keyField,
    fields: [field('cat', 'reference'), field('name', 'text'), field('hide', 'flag')],
});

describe('the head of an entry', () => {
    it('names the kind of thing its reference points at and what identifies it', () => {
        assert.equal(entryHead(descriptions, records('cat'), { cat: { k: 'cat', id: 4 }, hide: true }), 'Category 4');
    });

    it('says the code of a kind of reference it has no description of', () => {
        assert.equal(entryHead(descriptions, records('cat'), { cat: { k: 'page', id: 4 } }), 'page');
    });

    it('is the value itself when the key is a plain one', () => {
        assert.equal(entryHead(descriptions, records('name'), { name: 'Sale', hide: true }), 'Sale');
    });

    it('is empty when the list has no key or the entry holds nothing under it', () => {
        assert.equal(entryHead(descriptions, records(null), { name: 'Sale' }), '');
        assert.equal(entryHead(descriptions, records('name'), { hide: true }), '');
    });
});
