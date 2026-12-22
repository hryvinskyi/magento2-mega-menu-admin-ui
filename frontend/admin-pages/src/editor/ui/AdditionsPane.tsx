/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Which pane adds to the menu where a person asked to add: the one for blocks when the part they are adding into holds
 * blocks of a column, otherwise the one for the shop's categories and pages. The part answers, by the place its parts
 * stand in, so a kind another module brings that stands in a column is added to with the pane for blocks.
 */
import type { JSX } from 'preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import type { Timers } from '../application/autosave.ts';
import type { ThingSearching } from '../application/ports.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import { listedPlaceOf } from '../domain/blocks.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { locate, type Tree } from '../domain/tree.ts';
import { AddBlockPane } from './AddBlockPane.tsx';
import { AddPane } from './AddPane.tsx';

export interface AdditionsPaneProps {
    readonly tree: Tree;
    readonly descriptions: Descriptions;
    /** The part what is added stands inside; null for the end of the bar. */
    readonly into: string | null;
    readonly storeId: number | null;
    readonly searching: ThingSearching;
    readonly timers: Timers;
    readonly onAdd: (edit: TreeEdit) => void;
    readonly onBack: () => void;
    readonly logger: Logger;
}

export function AdditionsPane(props: AdditionsPaneProps): JSX.Element {
    const { tree, descriptions, into } = props;
    const holder = into === null ? null : locate(tree.parts, into)?.part ?? null;
    if (into !== null && holder !== null && listedPlaceOf(descriptions, holder) === 'column') {
        return <AddBlockPane tree={tree} descriptions={descriptions} into={into} onAdd={props.onAdd} onBack={props.onBack} />;
    }

    return <AddPane {...props} />;
}
