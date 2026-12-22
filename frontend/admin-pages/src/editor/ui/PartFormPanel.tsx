/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { Button, Icon, usePage } from '@hryvinskyi/admin-ui';
import { appendInsertion, blockDefaults, offeredKinds } from '../domain/blocks.ts';
import { glyphOf, partKind } from '../domain/kind-descriptions.ts';
import { typedTitleOf } from '../domain/part-title.ts';
import { locate } from '../domain/tree.ts';
import type { PartFormProps } from './PartForm.tsx';
import { PanelGrid } from './PartFormScreens.tsx';
import { useTitleView } from './title-view.ts';

export function ItemColumns({ part, parts, descriptions, screens, onEdit }: PartFormProps): JSX.Element {
    const { t } = usePage().translator;
    const columns = offeredKinds(descriptions, part).filter((kind) => kind.placeOfChildren === 'column');

    return (
        <>
            {screens && <PanelGrid columns={part.children} screens={screens} />}
            {onEdit && columns.map((kind) => (
                <Button key={kind.code} icon="add" variant="secondary" onClick={() => {
                    const insertion = appendInsertion(
                        parts ?? [], part.id, kind.code, blockDefaults(descriptions, parts ?? [], part.id, kind, null)
                    );
                    if (insertion) {
                        onEdit({ kind: 'add', insertion });
                    }
                }}>
                    {columns.length === 1 ? t('editor.blocks.add.panel') : kind.label}
                </Button>
            ))}
        </>
    );
}

export function ColumnContents(props: PartFormProps): JSX.Element {
    const { t, tn } = usePage().translator;
    const { part, parts = [], screens, descriptions, onSelect, onAddBlock } = props;
    const parent = locate(parts, part.id)?.parentId;
    const siblings = parent ? locate(parts, parent)?.part.children : undefined;
    const view = useTitleView().code;

    return (
        <>
            {screens && siblings && <PanelGrid columns={siblings} screens={screens} selected={part.id} />}
            <div class="hui-field">
                <span class="hui-field__label">{tn('editor.form.blocks', part.children.length)}</span>
                <div class="mega-menu-form__blocks">
                    {part.children.length === 0 && <span>{t('editor.form.empty')}</span>}
                    {part.children.map((block) => {
                        const kind = partKind(descriptions, block.kind);
                        const label = kind?.label ?? block.kind;
                        const heading = typedTitleOf(descriptions, block, view);
                        const name = heading ?? label;

                        return (
                            <div key={block.id}>
                                {kind && <Icon name={glyphOf(kind)} size={16} />}
                                <span>{name}</span>
                                {heading !== null && <small>{label}</small>}
                                {onSelect && (
                                    <button type="button" aria-label={t('editor.form.open', name)} onClick={() => onSelect(block.id)}>
                                        <Icon name="edit" size={18} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>
            {onAddBlock && (
                <Button variant="secondary" icon="add" onClick={onAddBlock}>{t('editor.blocks.add.column')}</Button>
            )}
        </>
    );
}
