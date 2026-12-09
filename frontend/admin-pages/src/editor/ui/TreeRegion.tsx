/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The pane that holds the menu's tree: the bar and everything that stands under it, where a part is chosen and where
 * a part is dragged somewhere else.
 *
 * It is a card whose head says what the menu holds and carries the way to add to it, and whose rows run to the
 * card's edges under that head. The way to add stands in the head because that is where a person looks for it: the
 * tree is the list it adds to, and what it adds goes at the end of the bar. A row's own menu is where something is
 * added inside one part instead, and it names that part.
 *
 * It is given the tree, the shop's descriptions of its kinds, which part is chosen and which one the preview shows,
 * and the one way to change the menu — `onEdit`, which is nothing at all for an admin who may only look, so a pane
 * that cannot offer a change is told so rather than left to ask. Every change it makes goes through that one way, so
 * the kinds' rules are mirrored in one place; the pane only asks, and draws the places the kinds accept.
 *
 * The tree is one stop of the Tab key and the arrow keys walk its rows; a part is picked up, carried and put down
 * with the keyboard as it is with the mouse, and the pane says in words what became of it.
 */
import type { JSX } from 'preact';
import { Button, Card, usePage } from '@hryvinskyi/admin-ui';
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
    /**
     * Opens what may be added to the menu, inside the part named or at the end of the bar when none is; null when
     * the admin may not change it.
     */
    readonly onAdd: ((into: string | null) => void) | null;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

/** The control the way back puts the keyboard on when nothing was added and no part was chosen. */
export const ADD_OPENER = 'mega-menu-editor-add';

const HINT = 'mega-menu-editor-tree-hint';

export function TreeRegion(props: TreeRegionProps): JSX.Element {
    const { translator } = usePage();
    const { tree, descriptions, selected, onAdd, onEdit } = props;
    const previewed = props.previewed ?? null;
    const { gesture, entries, tabStop, said, actions, register } = useTreeGesture({
        tree,
        descriptions,
        selected,
        words: translator,
        onSelect: props.onSelect,
        onEdit,
        onAddInto: onAdd,
    });
    const marked = markedBy(gesture);

    return (
        <Card
            icon="account_tree"
            title={translator.t('editor.tree.title')}
            subtitle={translator.tn('editor.tree.count', tree.parts.length)}
            flush
            aside={onAdd === null ? undefined : (
                <Button id={ADD_OPENER} variant="secondary" icon="add" onClick={() => onAdd(null)}>
                    {translator.t('editor.add.open')}
                </Button>
            )}
        >
            <div class="mega-menu-editor__tree">
                {tree.parts.length === 0 ? (
                    <p class="mega-menu-editor__nothing mega-menu-editor__tree-inset">
                        {translator.t('editor.tree.empty')}
                    </p>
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
                {onEdit === null ? null : (
                    <p
                        class="mega-menu-editor__nothing mega-menu-editor__tree-inset mega-menu-editor__tree-foot"
                        id={HINT}
                    >
                        {translator.t('editor.tree.hint')}
                    </p>
                )}
                <p class="hui-sr-only" role="status">{said}</p>
            </div>
        </Card>
    );
}
