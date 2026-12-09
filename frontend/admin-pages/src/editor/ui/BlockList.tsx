/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What one part holds, as a list: the columns of a panel, or the blocks of a column, each chosen by its name, and a
 * column holding its own list of blocks inside the panel's.
 *
 * What may be added is whatever the descriptions say stands where the list's parts stand, in their order, so a kind
 * another module brings is offered without a line here changing. Adding is one choice: the kind chosen is added after
 * everything the list holds, and the menu says whether the kinds allow it.
 */
import type { JSX } from 'preact';
import { Badge, Button, FieldRow, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import type { TreeEdit } from '../application/tree-edits.ts';
import { appendInsertion, listedPlaceOf, offeredKinds } from '../domain/blocks.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import type { Part } from '../domain/tree.ts';
import { LIST_WORDS, nameAt, nameInTree } from './BlockNames.ts';

export interface BlockListProps {
    /** The part whose parts are listed. */
    readonly holder: Part;
    readonly descriptions: Descriptions;
    /** The bar the holder stands in. */
    readonly parts: readonly Part[];
    /** The identifier of the chosen part. */
    readonly selected: string;
    readonly onSelect: (partId: string) => void;
    /** Changes the menu; null when the admin may not change it. */
    readonly onEdit: ((edit: TreeEdit) => void) | null;
}

export function BlockList(props: BlockListProps): JSX.Element | null {
    const { holder, descriptions, parts, selected, onSelect, onEdit } = props;
    const { translator } = usePage();
    const place = listedPlaceOf(descriptions, holder);
    if (place === null) {
        return null;
    }
    const words = LIST_WORDS[place];
    const kinds = offeredKinds(descriptions, holder);
    const addId = `mega-menu-blocks-${holder.id}-add`;
    const add = (code: string): void => {
        const insertion = appendInsertion(parts, holder.id, code);
        if (code !== '' && insertion !== null) {
            onEdit?.({ kind: 'add', insertion });
        }
    };

    return (
        <div class="mega-menu-blocks__list" role="group" aria-label={nameInTree(descriptions, parts, holder, translator)}>
            <h3 class="mega-menu-editor__region-title">{translator.t(words.title)}</h3>
            {words.note === null ? null : <p class="mega-menu-editor__nothing">{translator.t(words.note)}</p>}
            {holder.children.length === 0 ? (
                <p class="mega-menu-editor__nothing">{translator.t('editor.blocks.empty')}</p>
            ) : (
                <ul class="mega-menu-list">
                    {holder.children.map((child, at) => (
                        <li key={child.id} class="mega-menu-list__item" aria-current={child.id === selected ? 'true' : undefined}>
                            <div class="mega-menu-list__row">
                                <div class="mega-menu-list__main">
                                    <Button variant={child.id === selected ? 'secondary' : 'quiet'} onClick={() => onSelect(child.id)}>
                                        {nameAt(descriptions, child, at + 1, translator)}
                                    </Button>
                                </div>
                                <div class="mega-menu-list__aside">
                                    <Badge>{partKind(descriptions, child.kind)?.label ?? child.kind}</Badge>
                                </div>
                            </div>
                            <BlockList {...props} holder={child} />
                        </li>
                    ))}
                </ul>
            )}
            {onEdit === null || kinds.length === 0 ? null : (
                <FieldRow controlId={addId} label={translator.t(words.add)}>
                    <SelectInput
                        id={addId}
                        value=""
                        width="full"
                        options={[
                            { value: '', label: translator.t('editor.blocks.choose') },
                            ...kinds.map((kind) => ({ value: kind.code, label: kind.label })),
                        ]}
                        onChange={add}
                    />
                </FieldRow>
            )}
        </div>
    );
}
