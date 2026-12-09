/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a chosen part of a list offers beside its form: to move to the end of another column of its panel, and to be
 * taken out. A part that still holds a list of its own says it is emptied first instead of offering to be taken out.
 *
 * Moving is the menu's own move: the part keeps its identifier and everything it holds, and the kinds decide whether
 * it may stand there. The tree's drag reaches any place of the menu; this reaches the end of a column in one step,
 * naming the column.
 */
import type { JSX } from 'preact';
import { Button, FieldRow, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import { columnsBeside, moveToEnd, removable } from '../domain/blocks.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { Part } from '../domain/tree.ts';
import { nameAt } from './BlockNames.ts';

export interface BlockControlsProps {
    readonly part: Part;
    readonly descriptions: Descriptions;
    readonly parts: readonly Part[];
    readonly onEdit: (edit: TreeEdit) => void;
}

export function BlockControls({ part, descriptions, parts, onEdit }: BlockControlsProps): JSX.Element {
    const { translator } = usePage();
    const beside = columnsBeside(descriptions, parts, part.id);
    const moveId = `mega-menu-blocks-${part.id}-move`;
    const move = (columnId: string): void => {
        const change = moveToEnd(parts, part.id, columnId);
        if (columnId !== '' && change !== null) {
            onEdit({ kind: 'move', move: change });
        }
    };

    return (
        <div class="mega-menu-blocks__controls">
            {beside.length === 0 ? null : (
                <FieldRow controlId={moveId} label={translator.t('editor.blocks.moveTo')}>
                    <SelectInput
                        id={moveId}
                        value=""
                        width="full"
                        options={[
                            { value: '', label: translator.t('editor.blocks.choose') },
                            ...beside.map((column) => ({
                                value: column.part.id,
                                label: nameAt(descriptions, column.part, column.position, translator),
                            })),
                        ]}
                        onChange={move}
                    />
                </FieldRow>
            )}
            {removable(descriptions, part) ? (
                <Button variant="tertiary" icon="delete" onClick={() => onEdit({ kind: 'remove', partId: part.id })}>
                    {translator.t('editor.blocks.remove', partKind(descriptions, part.kind)?.label ?? part.kind)}
                </Button>
            ) : (
                <p class="mega-menu-editor__nothing">{translator.t('editor.blocks.removeEmptyFirst')}</p>
            )}
        </div>
    );
}
