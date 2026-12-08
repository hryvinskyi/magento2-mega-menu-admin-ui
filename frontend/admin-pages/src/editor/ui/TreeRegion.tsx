/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The region of the screen that holds the menu's tree: the bar and everything that stands under it, where a part is
 * chosen and where a part is dragged somewhere else.
 *
 * It is given the tree, the shop's descriptions of its kinds, which part is chosen and which one the preview shows,
 * and the one way to change the menu — `onEdit`, which is nothing at all for an admin who may only look, so a region
 * that cannot offer a change is told so rather than left to ask. Every change it makes goes through that one way, so
 * the kinds' rules are mirrored in one place; the region only asks, and draws the places the kinds accept.
 *
 * The tree is one stop of the Tab key and the arrow keys walk its rows; a part is picked up, carried and put down
 * with the keyboard as it is with the mouse, and the region says in words what became of it.
 */
import type { JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { Tree } from '../domain/tree.ts';
import { TreeItem } from './TreeItem.tsx';
import { TreeSlot } from './TreeSlot.tsx';
import { markedBy } from './tree-gesture.ts';
import { partName, slotKey } from './tree-layout.ts';
import { useTreeGesture } from './use-tree-gesture.ts';

export interface TreeRegionProps {
    readonly tree: Tree;
    /** What every kind of the shop says about itself. */
    readonly descriptions: Descriptions;
    /** The identifier of the selected part; null when none is. */
    readonly selected: string | null;
    /** The identifier of the part the preview shows; null when it shows none. */
    readonly previewed?: string | null | undefined;
    readonly onSelect: (partId: string | null) => void;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

const HEADING = 'mega-menu-editor-tree-title';
const HINT = 'mega-menu-editor-tree-hint';

export function TreeRegion(props: TreeRegionProps): JSX.Element {
    const { translator } = usePage();
    const { tree, descriptions, selected, onEdit } = props;
    const previewed = props.previewed ?? null;
    const { gesture, entries, tabStop, said, actions, register } = useTreeGesture({
        tree,
        descriptions,
        selected,
        words: translator,
        onSelect: props.onSelect,
        onEdit,
    });
    const marked = markedBy(gesture);

    return (
        <section class="mega-menu-editor__tree" aria-labelledby={HEADING}>
            <h2 class="mega-menu-editor__region-title" id={HEADING}>{translator.t('editor.tree.title')}</h2>
            <p class="mega-menu-editor__bar-count">{translator.tn('editor.tree.count', tree.parts.length)}</p>
            {onEdit === null ? null : <p class="mega-menu-editor__nothing" id={HINT}>{translator.t('editor.tree.hint')}</p>}
            {tree.parts.length === 0 ? (
                <p class="mega-menu-editor__nothing">{translator.t('editor.tree.empty')}</p>
            ) : (
                <div
                    class="mega-menu-tree"
                    role="tree"
                    aria-label={translator.t('editor.tree.label')}
                    aria-describedby={onEdit === null ? undefined : HINT}
                    data-gesture={gesture.mode}
                    onFocusOut={(event) => actions.focusLeft(event)}
                >
                    {entries.map((entry) => (entry.type === 'row' ? (
                        <TreeItem
                            key={entry.part.id}
                            row={entry}
                            name={partName(descriptions, entry.part)}
                            kind={partKind(descriptions, entry.part.kind)?.label ?? entry.part.kind}
                            selected={entry.part.id === selected}
                            previewed={entry.part.id === previewed}
                            previewedLabel={translator.t('editor.tree.previewed')}
                            tabbable={entry.part.id === tabStop}
                            movable={onEdit !== null}
                            actions={actions}
                            register={register}
                        />
                    ) : (
                        <TreeSlot
                            key={`slot-${slotKey(entry.parentId, entry.index)}`}
                            slot={entry}
                            marked={marked === slotKey(entry.parentId, entry.index)}
                            actions={actions}
                        />
                    )))}
                </div>
            )}
            <p class="hui-sr-only" role="status">{said}</p>
        </section>
    );
}
