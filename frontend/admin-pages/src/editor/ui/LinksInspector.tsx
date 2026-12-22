/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useContext } from 'preact/hooks';
import { FieldRow, Icon, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import { appendInsertion } from '../domain/blocks.ts';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import { isObject } from '../domain/field-values.ts';
import { fieldOf, partKind } from '../domain/kind-descriptions.ts';
import { typedTitleOf } from '../domain/part-title.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { useLinked } from './linked-naming.ts';
import type { PartFormProps } from './PartForm.tsx';
import { useTitleView } from './title-view.ts';
import { CheckedParts } from './tree-marks.ts';
import { partName } from './tree-layout.ts';
import { useDestinations } from './use-destinations.ts';

const icons: ReadonlyMap<string, string> = new Map([['cat', 'folder'], ['cms', 'article']]);

export function LinksInspector(props: PartFormProps & { catalogue: Catalogue }): JSX.Element {
    const { t } = usePage().translator;
    const { part, kind, descriptions, parts, catalogue, onEdit, onSelect } = props;
    const linked = useLinked();
    const checked = useContext(CheckedParts);
    const view = useTitleView().code;
    const targets = useDestinations(catalogue);
    const child = partKind(descriptions, 'link');
    const field = child && fieldOf(child, 'link');
    const add = (reference: StoredObject) => {
        const insertion = appendInsertion(parts ?? [], part.id, 'link', { link: reference });
        if (insertion) {
            onEdit?.({ kind: 'add', insertion, stay: true });
        }
    };
    const id = 'mega-menu-add-' + part.id;

    return (
        <>
            <ul class="mega-menu-list mega-menu-block-list" aria-label={kind.label}>
                {part.children.length === 0 && <li>{t('editor.block.noLinks')}</li>}
                {part.children.map((link, index) => {
                    const reference = link.values['link'];
                    const code = isObject(reference) ? String(reference['k']) : '';
                    const target = isObject(reference) ? targets.find((one) =>
                        one.reference['k'] === code && one.reference['id'] === reference['id']) : undefined;
                    const name = typedTitleOf(descriptions, link, view) ?? linked(reference)?.name
                        ?? partName(descriptions, link, linked, view);
                    const off = target?.active === false;
                    const fault = off ? undefined : checked?.(link)[0]?.label;
                    const meta = code === 'cat' ? 'editor.form.category' : code === 'cms' ? 'editor.block.pageLabel' : 'editor.block.address';

                    return (
                        <li key={link.id} class="mega-menu-list__item" data-inactive={off || fault !== undefined || undefined}>
                            <Icon name={icons.get(code) ?? 'link'} size={16} />
                            <div class="mega-menu-list__main">
                                <button type="button" disabled={!onSelect} onClick={() => onSelect?.(link.id)}>{name}</button>
                                <small>{fault ?? t(off ? 'editor.block.off' : meta)}</small>
                            </div>
                            {onEdit && <>
                                <button type="button" disabled={index === 0} aria-label={t('editor.tree.menu.moveUp')}
                                    onClick={() => onEdit({ kind: 'move', move: { partId: link.id, parentId: part.id, index: index - 1 } })}>
                                    <Icon name="arrow_upward" size={18} />
                                </button>
                                <button type="button" aria-label={t('editor.block.remove', name)}
                                    onClick={() => onEdit({ kind: 'remove', partId: link.id })}>
                                    <Icon name="close" size={18} />
                                </button>
                            </>}
                        </li>
                    );
                })}
            </ul>
            {field && onEdit && (
                <FieldRow controlId={id} label={t('editor.block.addLink')} help={field.help} helpPlacement="below">
                    <SelectInput id={id} value="" width="full" options={[
                        { value: '', label: t('editor.block.choose') },
                        ...targets.map(({ value, label }) => ({ value, label })),
                    ]} onChange={(value) => {
                        const target = targets.find((one) => one.value === value);
                        if (target) {
                            add(target.reference);
                        }
                    }} />
                </FieldRow>
            )}
        </>
    );
}
