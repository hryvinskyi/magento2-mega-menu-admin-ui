/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The blocks of a panel, under the form of the chosen part: when the part holds columns or blocks, the lists of them
 * with what may be added to each, and when the part stands in such a list, what it offers beside its form — a move
 * to another column, and being taken out.
 *
 * A panel and tabs hold the same columns, which the engine repeats for each subcategory a tab is made of, so this is
 * the one screen for both and the panel's list says so. A block's own fields are the form's. Every change goes
 * through the one way the screen changes the menu, which is nothing at all for an admin who may only look: the lists
 * are then drawn whole, with nothing to add, move or take out.
 */
import type { JSX } from 'preact';
import type { TreeEdit } from '../application/tree-edits.ts';
import { standsInList } from '../domain/blocks.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { Part } from '../domain/tree.ts';
import { BlockControls } from './BlockControls.tsx';
import { BlockList } from './BlockList.tsx';

export interface BlockRegionProps {
    /** The chosen part; null when none is. */
    readonly part: Part | null;
    readonly descriptions: Descriptions;
    /** The bar the part stands in. */
    readonly parts: readonly Part[];
    readonly onSelect: (partId: string) => void;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

export function BlockRegion({ part, descriptions, parts, onSelect, onEdit }: BlockRegionProps): JSX.Element | null {
    if (part === null) {
        return null;
    }

    return (
        <div class="mega-menu-blocks">
            <BlockList
                holder={part}
                descriptions={descriptions}
                parts={parts}
                selected={part.id}
                onSelect={onSelect}
                onEdit={onEdit}
            />
            {onEdit === null || !standsInList(descriptions, parts, part.id) ? null : (
                <BlockControls part={part} descriptions={descriptions} parts={parts} onEdit={onEdit} />
            )}
        </div>
    );
}
