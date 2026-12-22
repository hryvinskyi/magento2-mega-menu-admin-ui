/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The stored form of a menu's tree, read and written: `{"v": 1, "kids": [...]}`, each part an object with its
 * identifier `id`, its kind `k`, its own fields, and `kids` for a part that lists what is inside it.
 *
 * Nothing is taken on trust: every field is read as stored data, and the first thing that is no tree stops the read
 * with the place of it in the document, as the engine names a place (`kids[1].kids[0].w`). The read refuses only what
 * makes the document no tree to work with — what a kind demands of its fields is the engine's to say, and a field
 * read here is written back exactly as it arrived.
 *
 * The form the document names is carried rather than written anew, and so is the list of children of a part that has
 * one, so a draft read and saved again is the draft that arrived.
 */
import { nextIdAbove } from './part-ids.ts';
import { at, atIndex, isFields, readStored, type StoredObject, type StoredValue } from './stored-values.ts';
import { subtreeIds, type Part, type Tree } from './tree.ts';

const VERSION = 'v';
const CHILDREN = 'kids';
const IDENTIFIER = 'id';
const KIND = 'k';

/** Why a document is no tree to read. */
export type TreeFaultCode =
    | 'not-an-object'
    | 'no-version'
    | 'children-not-a-list'
    | 'part-not-an-object'
    | 'no-identifier'
    | 'identifier-twice'
    | 'no-kind'
    | 'field-not-stored';

/** What is wrong, and where in the document it stands. */
export interface TreeFault {
    readonly code: TreeFaultCode;
    readonly path: string;
}

export type ParsedTree =
    | { readonly ok: true; readonly tree: Tree }
    | { readonly ok: false; readonly fault: TreeFault };

type ReadParts =
    | { readonly ok: true; readonly parts: readonly Part[] }
    | { readonly ok: false; readonly fault: TreeFault };

type ReadPart =
    | { readonly ok: true; readonly part: Part }
    | { readonly ok: false; readonly fault: TreeFault };

const faulty = (code: TreeFaultCode, path: string): { ok: false; fault: TreeFault } =>
    ({ ok: false, fault: { code, path } });

function readParts(entries: readonly unknown[], path: string, seen: Set<string>): ReadParts {
    const parts: Part[] = [];
    for (const entry of entries) {
        const read = readPart(entry, atIndex(path, parts.length), seen);
        if (!read.ok) {
            return read;
        }
        parts.push(read.part);
    }

    return { ok: true, parts };
}

function readPart(entry: unknown, path: string, seen: Set<string>): ReadPart {
    if (!isFields(entry)) {
        return faulty('part-not-an-object', path);
    }
    const id = entry[IDENTIFIER];
    if (typeof id !== 'string' || id === '') {
        return faulty('no-identifier', at(path, IDENTIFIER));
    }
    if (seen.has(id)) {
        return faulty('identifier-twice', at(path, IDENTIFIER));
    }
    seen.add(id);
    const kind = entry[KIND];
    if (typeof kind !== 'string' || kind === '') {
        return faulty('no-kind', at(path, KIND));
    }
    const values: Record<string, StoredValue> = {};
    for (const [field, value] of Object.entries(entry)) {
        if (field === IDENTIFIER || field === KIND || field === CHILDREN) {
            continue;
        }
        const read = readStored(value, at(path, field));
        if (!read.ok) {
            return faulty('field-not-stored', read.path);
        }
        values[field] = read.value;
    }
    const listsChildren = Object.hasOwn(entry, CHILDREN);
    const listed = entry[CHILDREN];
    if (listsChildren && !Array.isArray(listed)) {
        return faulty('children-not-a-list', at(path, CHILDREN));
    }
    const inside: readonly unknown[] = Array.isArray(listed) ? listed : [];
    const children = readParts(inside, at(path, CHILDREN), seen);
    if (!children.ok) {
        return children;
    }

    return { ok: true, part: { id, kind, values, children: children.parts, listsChildren } };
}

/**
 * The tree a stored document holds, or what makes it no tree and where that stands
 *
 * `mark` sets the parts added to this reading of the menu apart from those of every other; a reading nothing is added
 * to needs none.
 */
export function parseTree(document: unknown, mark = ''): ParsedTree {
    if (!isFields(document)) {
        return faulty('not-an-object', '');
    }
    const version = document[VERSION];
    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
        return faulty('no-version', VERSION);
    }
    const listed = document[CHILDREN];
    if (listed !== undefined && !Array.isArray(listed)) {
        return faulty('children-not-a-list', CHILDREN);
    }
    const entries: readonly unknown[] = Array.isArray(listed) ? listed : [];
    const read = readParts(entries, CHILDREN, new Set<string>());
    if (!read.ok) {
        return read;
    }
    const ids = read.parts.flatMap((part) => [...subtreeIds(part)]);

    return {
        ok: true,
        tree: { parts: read.parts, version, revision: 0, nextId: nextIdAbove(ids, mark) },
    };
}

function printParts(parts: readonly Part[]): readonly StoredValue[] {
    return parts.map((part) => printPart(part));
}

function printPart(part: Part): StoredObject {
    const printed: Record<string, StoredValue> = { [IDENTIFIER]: part.id, [KIND]: part.kind, ...part.values };
    if (part.children.length > 0 || part.listsChildren) {
        printed[CHILDREN] = printParts(part.children);
    }

    return printed;
}

/** The tree in the stored form the engine reads: the identifier and the kind first, then the fields, then what is inside. */
export const printTree = (tree: Tree): StoredObject =>
    ({ [VERSION]: tree.version, [CHILDREN]: printParts(tree.parts) });
