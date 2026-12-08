/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the kinds of a shop become when the page's document is read: the flat tables the server sends — one row per
 * field with the record it stands inside, one row per value a field offers — back as the nesting the editor's model
 * works with, and a kind newer than this screen read as far as the screen understands it instead of refusing the
 * whole menu.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { at, isContractError } from '@hryvinskyi/admin-ui';
import {
    describedField,
    describedKind,
    editorData,
    offeredValue,
} from '../../test/editor-document-fixtures.ts';
import {
    fieldOf,
    glyphOf,
    groupOf,
    partKind,
    type Descriptions,
    type FieldDescription,
    type KindDescription,
} from '../domain/kind-descriptions.ts';
import { parseDescriptions } from './described-kinds.ts';

/** The place a member of the document stands, as the kit's readers name it. */
const place = (...keys: readonly (string | number)[]): string =>
    keys.reduce<string>((path, key) => (typeof key === 'number' ? `${path}[${key}]` : at(path, key)), '$');

/** The names of a list of fields, in their order. */
const names = (fields: readonly FieldDescription[]): readonly string[] => fields.map((field) => field.name);

/** The shop's kinds as the document describes them. */
const kindsOf = (data: Record<string, unknown> = editorData()): Descriptions => parseDescriptions(data, '$');

/** One kind of the shop's descriptions; the test fails when the shop has no such kind. */
function kind(code: string): KindDescription {
    const found = partKind(kindsOf(), code);
    assert.ok(found !== null, `the shop has a kind "${code}"`);

    return found;
}

/** One field of a kind; the test fails when the kind does not describe it. */
function field(code: string, name: string): FieldDescription {
    const found = fieldOf(kind(code), name);
    assert.ok(found !== null, `the kind "${code}" has a field "${name}"`);

    return found;
}

describe('a kind’s fields', () => {
    it('holds the fields of a record inside that record, in the order the server listed them', () => {
        const records = field('cats', 'ov');

        assert.deepEqual(names(kind('cats').fields), ['root', 'sort', 'ov']);
        assert.equal(records.type, 'records');
        assert.equal(records.keyField, 'cat');
        assert.deepEqual(names(records.fields), ['cat', 'show', 'hide']);
    });

    it('carries each field’s limits and the kinds of reference it takes, whether this screen knows them or not', () => {
        const link = field('item', 'link');
        const badge = field('item', 'badge');

        assert.deepEqual([link.required, link.referenceKinds], [true, ['cat', 'url', 'none']]);
        assert.deepEqual([badge.required, badge.maxLength], [false, 40]);
        assert.deepEqual(field('cats', 'root').referenceKinds, ['cat', 'root']);
    });
});

describe('the values a field offers', () => {
    it('stand under the field that offers them, in the order offered', () => {
        const sub = field('item', 'sub');

        assert.deepEqual(sub.choices.map((choice) => choice.value), ['none', 'drop', 'mega']);
        assert.deepEqual(sub.choices[1], { value: 'drop', label: 'A dropdown' });
    });

    it('stand under a field inside a record, told apart from a field of the kind itself', () => {
        const inside = field('cats', 'ov').fields.find((one) => one.name === 'show');

        assert.deepEqual(inside?.choices.map((choice) => choice.value), ['links', 'tiles']);
        assert.deepEqual(field('cats', 'sort').choices.map((choice) => choice.value), ['pos', 'name']);
    });
});

describe('a kind newer than this screen', () => {
    it('arrives with the fields the screen can draw, without the one it cannot, and without anything inside it', () => {
        const newer = kind('future');

        assert.deepEqual(names(newer.fields), ['t']);
        assert.deepEqual(newer.fields[0]?.choices.map((choice) => choice.value), ['any']);
    });

    it('stands only in the places this screen knows', () => {
        assert.deepEqual(kind('future').places, ['column']);
    });
});

describe('what a new part of a kind starts with', () => {
    it('arrives as the stored fields it is, however deep', () => {
        assert.deepEqual(kind('item').startingValues, { link: { k: 'none' }, sub: 'none' });
    });

    it('is nothing for a kind that starts with no value of its own', () => {
        assert.deepEqual(kind('links').startingValues, {});
    });
});

describe('every other thing a kind says about itself', () => {
    it('is read into its place: where its parts stand, what opens under it, and what it starts out holding', () => {
        const kinds = kindsOf();
        const panel = kinds.submenus.find((shape) => shape.code === 'mega');

        assert.deepEqual(kinds.parts.map((one) => one.code), ['item', 'cats', 'links', 'future']);
        assert.deepEqual(kinds.references.map((one) => one.code), ['cat', 'url', 'none']);
        assert.deepEqual([partKind(kinds, 'links')?.placeOfChildren, partKind(kinds, 'item')?.placeOfChildren], ['block', null]);
        assert.equal(partKind(kinds, 'item')?.submenuField, 'sub');
        assert.deepEqual([panel?.places, panel?.maxDepth, panel?.startingChildren], [['top'], null, ['col']]);
        assert.equal(kinds.submenus.find((shape) => shape.code === 'drop')?.maxDepth, 3);
        assert.deepEqual(kinds.references.find((one) => one.code === 'cat')?.fields.map((one) => one.minimum), [2]);
    });
});

describe('a document that is no description', () => {
    const faulty: readonly (readonly [string, Record<string, unknown>, string])[] = [
        ['no kinds of part at all', editorData({ partKinds: undefined }), place('partKinds')],
        ['a kind without its code', editorData({ partKinds: [describedKind({ code: undefined })] }), place('partKinds', 0, 'code')],
        [
            'a field that says nothing of what it holds',
            editorData({ partKinds: [describedKind({ fields: [describedField({ type: undefined })] })] }),
            place('partKinds', 0, 'fields', 0, 'type'),
        ],
        [
            'a value offered by no named field',
            editorData({ partKinds: [describedKind({ choices: [{ ...offeredValue('sub', 'none', 'Nothing'), field: undefined }] })] }),
            place('partKinds', 0, 'choices', 0, 'field'),
        ],
        [
            'a shape of submenu without its places',
            editorData({ submenuShapes: [{ code: 'drop', label: 'A dropdown' }] }),
            place('submenuShapes', 0, 'places'),
        ],
        [
            'a kind of reference without its code',
            editorData({ referenceKinds: [{ label: 'A category', fields: [], choices: [] }] }),
            place('referenceKinds', 0, 'code'),
        ],
    ];

    for (const [what, data, where] of faulty) {
        it(`is refused for ${what}, naming where it stands`, () => {
            assert.throws(
                () => parseDescriptions(data, '$'),
                (error: unknown) => isContractError(error) && error.path === where,
                `${what}: expected a contract fault at ${where}`,
            );
        });
    }
});

describe('the glyph a kind is drawn with and the section each field stands in', () => {
    it('are read from the document, in the order the kind lists its fields', () => {
        const described = parseDescriptions(editorData({
            partKinds: [describedKind({
                code: 'item',
                icon: 'label',
                fields: [
                    describedField({ name: 't', type: 'titles', group: 'Title and link' }),
                    describedField({ name: 'link', type: 'reference', group: 'Title and link' }),
                    describedField({ name: 'badge', group: 'Emphasis' }),
                    describedField({ name: 'cond', type: 'rule', group: 'Display' }),
                ],
            })],
        }), '$');
        const item = partKind(described, 'item');

        assert.ok(item !== null, 'the shop has a kind "item"');
        assert.equal(glyphOf(item), 'label');
        assert.deepEqual(
            item.fields.map((one) => groupOf(one)),
            ['Title and link', 'Title and link', 'Emphasis', 'Display'],
        );
    });

    it('are an empty glyph and one unnamed section for a document that carries neither', () => {
        const item = kind('item');

        assert.equal(glyphOf(item), '', 'a kind the engine describes without a glyph');
        assert.deepEqual(item.fields.map((one) => groupOf(one)), item.fields.map(() => ''));
        assert.ok(item.fields.length > 0, 'the kind has fields to stand in that section');
    });
});
