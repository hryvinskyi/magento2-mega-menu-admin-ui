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
import { useMemo } from 'preact/hooks';
import { Button, Card, usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import { barSummary } from '../domain/bar-summary.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import type { Tree } from '../domain/tree.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import { groupLinesOf } from './group-lines.ts';
import { useLinked } from './linked-naming.ts';
import { TreeAutoRow } from './TreeAutoRow.tsx';
import { TreeItem } from './TreeItem.tsx';
import { TreeSlot } from './TreeSlot.tsx';
import { useTitleView } from './title-view.ts';
import { markedBy } from './tree-gesture.ts';
import { slotKey } from './tree-layout.ts';
import { marksOf, type PartMarking } from './tree-marks.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import { rowName, rowSub } from './tree-row-words.ts';
import { useTreeGesture, type TreeMemory } from './use-tree-gesture.ts';

export interface TreeRegionProps {
    readonly memory?: TreeMemory;
    readonly tree: Tree;
    readonly screens?: InspectorScreens | null;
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
    /** What marks each part's row, in order; nothing marks no part. */
    readonly marks?: readonly PartMarking[] | undefined;
}

/** The control the way back puts the keyboard on when nothing was added and no part was chosen. */
export const ADD_OPENER = 'mega-menu-editor-add';

const HINT = 'mega-menu-editor-tree-hint';

export function TreeRegion(props: TreeRegionProps): JSX.Element {
    const { translator } = usePage();
    const { tree, descriptions, selected, onAdd, onEdit } = props;
    const linked = useLinked();
    const view = useTitleView().code;
    const previewed = props.previewed ?? null;
    const catalogue = listedCatalogue(useCatalogueStanding());
    const { t, tn } = translator;
    const groupLines = useMemo(
        () => (catalogue === null ? null : groupLinesOf(translator, descriptions, catalogue, view)),
        [catalogue, descriptions, translator, view]
    );
    const { gesture, entries, tabStop, said, actions, register } = useTreeGesture({
        memory: props.memory,
        tree,
        descriptions,
        selected,
        groupLines,
        words: translator,
        onSelect: props.onSelect,
        onEdit,
        onAddInto: onAdd,
    });
    const marked = markedBy(gesture);
    const summary = barSummary(descriptions, tree.parts, catalogue, view);

    return (
        <Card
            icon="account_tree"
            title={translator.t('editor.tree.title')}
            subtitle={summary.allFollow
                ? t('editor.tree.summaryAll', summary.inBar)
                : tn('editor.tree.summary', summary.following, summary.inBar)}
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
                        {entries.map((entry) => (entry.type === 'auto' ? (
                            <TreeAutoRow key={`auto-${entry.key}`} row={entry} />
                        ) : entry.type === 'row' ? (
                            <TreeItem
                                key={entry.part.id}
                                row={entry}
                                name={rowName(t, descriptions, entry.part, linked, view, tree.parts)}
                                sub={rowSub(t, descriptions, entry.part, view, props.screens)}
                                selected={entry.part.id === selected}
                                previewed={entry.part.id === previewed}
                                marks={marksOf(props.marks ?? [], entry.part)}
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
                    <>
                        <p class="hui-sr-only" id={HINT}>{t('editor.tree.hint')}</p>
                        <p class="mega-menu-editor__nothing mega-menu-editor__tree-inset mega-menu-editor__tree-foot">
                            {t(summary.onlyGroups ? 'editor.tree.footSeed' : 'editor.tree.foot')}
                        </p>
                    </>
                )}
                <p class="hui-sr-only" role="status">{said}</p>
            </div>
        </Card>
    );
}
