/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, ContractError, filledText, items, oneOf, record, text, wholeNumber } from '@hryvinskyi/admin-ui';
import { readStored, type StoredValue } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';
import { parseTree } from '../domain/tree-document.ts';

const KINDS = ['added', 'removed', 'moved', 'changed'] as const;
export type Kind = typeof KINDS[number];
export interface FieldChange {
    readonly field: string;
    readonly before: StoredValue;
    readonly after: StoredValue;
}
export interface TreeChange {
    readonly kind: Kind;
    readonly partId: string;
    readonly holderId: string;
    readonly position: number;
    readonly fields: readonly FieldChange[];
}
export interface Changes {
    readonly tree: readonly TreeChange[];
    readonly design: readonly FieldChange[];
}

function decoded(value: unknown, path: string): unknown {
    if (typeof value !== 'string') return value;
    try {
        return JSON.parse(value);
    } catch {
        throw new ContractError(path, 'stored JSON');
    }
}

/** The tree a server printed as text; `mark` sets the parts a person adds to it apart from those of any other reading. */
export function printedTree(value: unknown, path: string, mark?: string): Tree {
    const read = parseTree(decoded(filledText(value, path), path), mark);
    if (!read.ok) throw new ContractError(path + '.' + read.fault.path, 'a tree (' + read.fault.code + ')');
    return read.tree;
}

function stored(value: unknown, path: string): StoredValue {
    const read = readStored(decoded(value, path), path);
    if (!read.ok) throw new ContractError(read.path, 'a stored value');
    return read.value;
}

export function fieldChange(value: unknown, path: string): FieldChange {
    const fields = record(value, path);
    return {
        field: filledText(fields['field'], at(path, 'field')),
        before: stored(fields['before'], at(path, 'before')),
        after: stored(fields['after'], at(path, 'after')),
    };
}

export function treeChange(value: unknown, path: string): TreeChange {
    const fields = record(value, path);
    const kind = text(fields['kind'], at(path, 'kind'));
    return {
        partId: filledText(fields['partId'], at(path, 'partId')),
        kind: kind === 'set' ? 'changed' : oneOf(KINDS, kind, at(path, 'kind')),
        holderId: text(fields['holderId'], at(path, 'holderId')),
        position: wholeNumber(fields['position'], at(path, 'position')),
        fields: items(fields['fields'], at(path, 'fields'), fieldChange),
    };
}

export function readChanges(value: unknown, path: string): Changes {
    const fields = record(value, path);
    return {
        tree: items(fields['tree'], at(path, 'tree'), treeChange),
        design: items(fields['design'], at(path, 'design'), fieldChange),
    };
}

export const changeCount = (changes: Changes): number =>
    changes.tree.length + changes.design.length;
