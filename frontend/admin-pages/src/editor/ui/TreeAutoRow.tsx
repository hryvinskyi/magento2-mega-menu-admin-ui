/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A line of the tree for a category a group brings, in grey: the catalogue fills it in, so it is not chosen, moved or
 * given a menu here. Its indent follows its depth as a part's row does.
 */
import type { JSX } from 'preact';
import { Icon } from '@hryvinskyi/admin-ui';
import type { AutoRow } from './tree-layout.ts';
import { INDENT_PX } from './TreeSlot.tsx';

/** Where a row's left edge stands before its depth is counted. */
const ROW_INSET_PX = 10;

/** The glyph that says a line stands under what brings it. */
const UNDER = 'subdirectory_arrow_right';

export function TreeAutoRow({ row }: { readonly row: AutoRow }): JSX.Element {
    return (
        <div
            class="mega-menu-tree__row mega-menu-tree__row--auto"
            role="treeitem"
            aria-level={row.depth + 1}
            aria-selected="false"
            aria-disabled="true"
            style={{ paddingInlineStart: `${String(ROW_INSET_PX + row.depth * INDENT_PX)}px` }}
        >
            <span class="mega-menu-tree__noexpand" aria-hidden="true" />
            <span class="mega-menu-tree__glyph" aria-hidden="true"><Icon name={UNDER} size={18} /></span>
            <span class="mega-menu-tree__name">{row.name}</span>
            {row.sub === '' ? null : <span class="mega-menu-tree__sub">{row.sub}</span>}
        </div>
    );
}
