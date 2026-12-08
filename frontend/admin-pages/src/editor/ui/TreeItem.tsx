/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One part of the tree as a row: what it is called, what kind of part it is, and whether it is the one chosen or the
 * one the preview shows.
 *
 * Every row is one stop of the keyboard's arrows and the tree as a whole is one stop of the Tab key, which is the
 * row marked `tabbable`. A row an admin may move can be dragged by the mouse; one they may only look at cannot.
 */
import type { JSX } from 'preact';
import { Badge, Icon } from '@hryvinskyi/admin-ui';
import { INDENT_PX } from './TreeSlot.tsx';
import type { TreeActions } from './use-tree-gesture.ts';
import type { TreeRow } from './tree-layout.ts';

export interface TreeItemProps {
    readonly row: TreeRow;
    /** What the part is called: its title, else its kind. */
    readonly name: string;
    /** What kind of part it is. */
    readonly kind: string;
    readonly selected: boolean;
    /** Whether the preview is showing this part. */
    readonly previewed: boolean;
    /** What a person who cannot see the mark is told when the preview shows this part. */
    readonly previewedLabel: string;
    /** Whether this is the row the Tab key reaches. */
    readonly tabbable: boolean;
    /** Whether the mouse may pick it up. */
    readonly movable: boolean;
    readonly actions: Pick<TreeActions, 'select' | 'focused' | 'key' | 'dragStart' | 'dragEnd'>;
    readonly register: (partId: string, element: HTMLElement | null) => void;
}

export function TreeItem(props: TreeItemProps): JSX.Element {
    const { row, actions } = props;
    const id = row.part.id;

    return (
        <div
            ref={(element: HTMLElement | null) => props.register(id, element)}
            class="mega-menu-tree__row"
            role="treeitem"
            aria-level={row.depth + 1}
            aria-posinset={row.position}
            aria-setsize={row.siblings}
            aria-selected={props.selected}
            aria-current={props.previewed ? 'true' : undefined}
            tabIndex={props.tabbable ? 0 : -1}
            draggable={props.movable}
            data-part-id={id}
            data-carried={row.carried}
            style={{ marginInlineStart: `${String(row.depth * INDENT_PX)}px` }}
            onClick={() => actions.select(id)}
            onFocus={() => actions.focused(id)}
            onKeyDown={(event) => actions.key(event, id)}
            onDragStart={(event) => actions.dragStart(event, id)}
            onDragEnd={() => actions.dragEnd()}
        >
            {props.movable ? <span class="mega-menu-tree__grip" aria-hidden="true" /> : null}
            <span class="mega-menu-tree__name">{props.name}</span>
            <Badge>{props.kind}</Badge>
            {props.previewed ? <Icon name="visibility" size={16} label={props.previewedLabel} /> : null}
        </div>
    );
}
