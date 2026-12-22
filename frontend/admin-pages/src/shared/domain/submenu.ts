/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { partKind, type Descriptions, type KindDescription } from './kind-descriptions.ts';
import { textOf, type StoredObject } from './stored-values.ts';
import type { Part } from './tree.ts';

/** The shape an item holds, defaulting to the starting shape of its kind. */
export function heldShape(kind: KindDescription, values: StoredObject): string | null {
    const field = kind.submenuField;
    return field === null ? null : textOf(values, field) ?? textOf(kind.startingValues, field);
}

/** A submenu can be supplied by the catalogue even when the item has no stored children. */
export function firstSubmenu(descriptions: Pick<Descriptions, 'parts'>, parts: readonly Part[]): Part | undefined {
    return parts.find(part => {
        const kind = partKind(descriptions, part.kind);
        const shape = kind && heldShape(kind, part.values);
        return shape !== null && shape !== 'none';
    });
}
