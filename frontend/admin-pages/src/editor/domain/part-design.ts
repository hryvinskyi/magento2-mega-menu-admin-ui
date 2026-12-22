/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Setting the own design of a part: the whole design replaces the part's `ds` in one change, together with the
 * highlight when the change says so, so a choice that moves two fields never leaves the tree between them. Only a
 * part whose kind describes a design takes one, and a design that leaves nothing out takes `ds` out of the part.
 */
import { designFieldsOf, fieldOf, partKind, type Descriptions } from './kind-descriptions.ts';
import { DESIGN_FIELD, HIGHLIGHT_FIELD, withDesign } from './own-design.ts';
import { sameStored, withField, type StoredObject } from './stored-values.ts';
import { changed, refused, type Change } from './tree-changes.ts';
import { locate, replacePart, type Tree } from './tree.ts';

/** The own design a part is to hold, and what its highlight becomes with it; absent leaves the highlight as it is. */
export interface DesignChange {
    readonly partId: string;
    readonly design: StoredObject;
    readonly highlighted?: boolean;
}

/** Set the own design of one part, and its highlight when the change names one. */
export function setPartDesign(tree: Tree, descriptions: Descriptions, change: DesignChange): Change {
    const located = locate(tree.parts, change.partId);
    if (located === null) {
        return refused({ code: 'no-such-part', partId: change.partId });
    }
    const part = located.part;
    const kind = partKind(descriptions, part.kind);
    if (kind === null) {
        return refused({ code: 'kind-not-described', kind: part.kind });
    }
    if (designFieldsOf(kind).length === 0) {
        return refused({ code: 'field-not-described', kind: part.kind, field: DESIGN_FIELD });
    }
    if (change.highlighted !== undefined && fieldOf(kind, HIGHLIGHT_FIELD) === null) {
        return refused({ code: 'field-not-described', kind: part.kind, field: HIGHLIGHT_FIELD });
    }
    const designed = withDesign(part.values, change.design);
    const values = change.highlighted === undefined ? designed : withField(designed, HIGHLIGHT_FIELD, change.highlighted);
    if (sameStored(values, part.values)) {
        return changed(tree);
    }

    return changed({
        ...tree,
        parts: replacePart(tree.parts, { ...part, values }),
        revision: tree.revision + 1,
    });
}
