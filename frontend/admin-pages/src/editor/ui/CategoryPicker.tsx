/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { FieldRow, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import type { Catalogue, CatalogueCategory } from '../domain/catalogue-rows.ts';
import { categoryChoices, type CategoryUse } from '../domain/category-choices.ts';
import { isObject } from '../domain/field-values.ts';
import { tabCategories } from '../domain/tab-source.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from '../domain/stored-values.ts';
import { useLinked } from './linked-naming.ts';
import type { PartFormProps } from './PartForm.tsx';
import { ReadText } from './PartFormRead.tsx';

export interface CategoryPickerProps {
    readonly id: string;
    readonly label: string;
    readonly catalogue: Catalogue;
    readonly value: StoredValue | undefined;
    /** What is made from the category, which decides the ones offered. */
    readonly use: CategoryUse;
    /** Takes the category chosen; null when the admin may not change the menu. */
    readonly onChange: ((value: StoredObject) => void) | null;
    /** The tabs the setting stands in, whose own category can be followed; none outside them. */
    readonly tabs?: readonly CatalogueCategory[] | null;
    readonly help?: string | undefined;
}

interface Choice {
    readonly value: string;
    readonly name: string;
    readonly label: string;
    readonly reference: StoredObject;
}

const TAB: StoredObject = { [REFERENCE_KIND_FIELD]: 'tab' };

/** What tells one reference from another in the list: the category's number, or the word for one that is no category. */
const keyOf = (value: StoredValue | undefined): string => (isObject(value) ? String(value['id'] ?? value[REFERENCE_KIND_FIELD] ?? '') : '');

export function CategoryPicker(props: CategoryPickerProps): JSX.Element {
    const { t } = usePage().translator;
    const linked = useLinked();
    const { catalogue, value, use, onChange, tabs } = props;
    const stored = keyOf(value);
    const held = use === 'page' && stored === 'root' ? '' : stored;
    const choices: readonly Choice[] = [
        ...(tabs?.length || held === 'tab' ? [{ value: 'tab', name: t('editor.block.tab'), label: t('editor.block.tab'), reference: TAB }] : []),
        ...categoryChoices(catalogue, use, held === '' ? undefined : value).map(({ reference, name, nested, active }) => {
            const top = t('editor.block.top');
            const off = active ? '' : ' (' + t('editor.add.tag.off') + ')';

            return { value: keyOf(reference), name: (name ?? top) + off, label: (nested ?? top) + off, reference };
        }),
    ];
    const chosen = choices.find((choice) => choice.value === held);
    const missing = held === '' ? t('editor.block.choose') : linked(value)?.name ?? held;
    const options = choices.map(({ value: key, label }) => ({ value: key, label }));

    return (
        <FieldRow controlId={props.id} label={props.label} help={props.help} helpPlacement="below" labelFor={onChange !== null}>
            {onChange === null ? <ReadText id={props.id} text={chosen?.name ?? missing} /> : (
                <SelectInput id={props.id} value={held} width="full"
                    options={chosen ? options : [{ value: held, label: missing }, ...options]}
                    onChange={(key) => {
                        const next = choices.find((choice) => choice.value === key);
                        if (next && key !== held) {
                            onChange(next.reference);
                        }
                    }} />
            )}
        </FieldRow>
    );
}

export function TabsSource({ part, onField, catalogue }: PartFormProps & { catalogue: Catalogue }): JSX.Element {
    const { t } = usePage().translator;
    const source = part.values['src'];
    const names = tabCategories(catalogue, source).map(one => one.name);
    const help = names.length ? t('editor.block.tabsNow', names.length, names.join(', ')) : t('editor.tree.tabs.now', 0);

    return (
        <CategoryPicker id={'mega-menu-part-' + part.id + '-src'} label={t('editor.block.tabs')}
            catalogue={catalogue} value={source} use="tabs"
            help={source ? help : undefined}
            onChange={onField && ((value) => onField({ partId: part.id, field: 'src', value }))} />
    );
}
