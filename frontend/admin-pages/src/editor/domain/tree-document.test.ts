/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The stored document of a menu's tree, read and written: what the editor keeps of a part it cannot edit, and what
 * it refuses to read at all.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseTree, printTree, type TreeFault } from './tree-document.ts';

describe('a draft read and written again', () => {
    it('gives back every field of a part whose kind no screen can edit, and the list of children a part arrived with', () => {
        const document = {
            v: 1,
            kids: [
                {
                    id: 'stars1',
                    k: 'stars',
                    how: 'many',
                    count: 5,
                    half: true,
                    nothing: null,
                    of: { kind: 'golden', sizes: [1, 2, 3] },
                    each: [{ at: 'top' }, { at: 'end' }],
                },
                { id: 'it1', k: 'item', link: { k: 'none' }, sub: 'drop', kids: [] },
                { id: 'it2', k: 'item', link: { k: 'cat', id: 7 }, sub: 'none' },
            ],
        };
        const parsed = parseTree(document);
        assert.ok(parsed.ok);
        assert.deepEqual(printTree(parsed.tree), document);
    });
});

describe('what is no tree to read', () => {
    const rows: readonly (readonly [string, unknown, TreeFault])[] = [
        ['a document that is not an object', [1, 2], { code: 'not-an-object', path: '' }],
        ['a document naming no form of its own', { kids: [] }, { code: 'no-version', path: 'v' }],
        ['a document whose parts are not a list', { v: 1, kids: { id: 'a' } }, { code: 'children-not-a-list', path: 'kids' }],
        ['a part that is not an object', { v: 1, kids: ['item'] }, { code: 'part-not-an-object', path: 'kids[0]' }],
        ['a part with no identifier', { v: 1, kids: [{ k: 'cats' }] }, { code: 'no-identifier', path: 'kids[0].id' }],
        [
            'an identifier two parts share, since the editor addresses a part by it',
            { v: 1, kids: [{ id: 'a', k: 'cats' }, { id: 'a', k: 'cats' }] },
            { code: 'identifier-twice', path: 'kids[1].id' },
        ],
        ['a part naming no kind', { v: 1, kids: [{ id: 'a' }] }, { code: 'no-kind', path: 'kids[0].k' }],
        [
            'a part inside a part, named by its place in the document',
            { v: 1, kids: [{ id: 'a', k: 'item', kids: [{ id: 'b' }] }] },
            { code: 'no-kind', path: 'kids[0].kids[0].k' },
        ],
        [
            'children that are not a list',
            { v: 1, kids: [{ id: 'a', k: 'item', kids: 'b' }] },
            { code: 'children-not-a-list', path: 'kids[0].kids' },
        ],
        [
            'a field no stored document can hold',
            { v: 1, kids: [{ id: 'a', k: 'cats', root: undefined }] },
            { code: 'field-not-stored', path: 'kids[0].root' },
        ],
    ];
    for (const [rule, document, fault] of rows) {
        it(`is refused: ${rule}`, () => {
            const parsed = parseTree(document);
            assert.ok(!parsed.ok);
            assert.deepEqual(parsed.fault, fault);
        });
    }
});
