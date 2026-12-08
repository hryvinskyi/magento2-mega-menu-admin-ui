/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The region of the screen that holds the menu's tree: the bar and everything that stands under it, where a part is
 * chosen and where a part is dragged somewhere else.
 *
 * It is given the bar, which part is selected, and the one way to change the menu — `onEdit`, which is nothing at
 * all for an admin who may only look, so a region that cannot offer a change is told so rather than left to ask.
 * Every change it makes goes through that one way, so the kinds' rules are mirrored in one place.
 */
import type { JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { Part } from '../domain/tree.ts';

export interface TreeRegionProps {
    /** The items of the bar, in their order. */
    readonly parts: readonly Part[];
    /** The identifier of the selected part; null when none is. */
    readonly selected: string | null;
    readonly onSelect: (partId: string | null) => void;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

const HEADING = 'mega-menu-editor-tree-title';

export function TreeRegion(props: TreeRegionProps): JSX.Element {
    const { translator } = usePage();

    return (
        <section class="mega-menu-editor__tree" aria-labelledby={HEADING}>
            <h2 class="mega-menu-editor__region-title" id={HEADING}>{translator.t('editor.tree.title')}</h2>
            <p class="mega-menu-editor__bar-count">{translator.tn('editor.tree.count', props.parts.length)}</p>
        </section>
    );
}
