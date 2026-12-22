/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The control of a reference: a choice of the kind of thing it points at, among the kinds the field accepts, and the
 * fields that kind of reference has.
 *
 * Nothing here knows what a category's reference or an address holds: the kinds a field accepts come from the field's
 * description, and the fields of the chosen kind from that kind's own. A reference that is not whole — a category
 * with no identifier yet — stays in the control, and the part keeps the reference it had.
 */
import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { FieldRow, MessageStrip, SelectInput, usePage, type SelectOption } from '@hryvinskyi/admin-ui';
import { catalogueRows, type Catalogue } from '../domain/catalogue-rows.ts';
import {
    ADDRESS_FIELD,
    ADDRESS_REFERENCE_KIND,
    CATEGORY_REFERENCE_KIND,
    NO_REFERENCE_KIND,
    PAGE_REFERENCE_KIND,
} from '../domain/reference-kinds.ts';
import { isComplete, isObject } from '../domain/field-values.ts';
import { referenceKind } from '../domain/kind-descriptions.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from '../domain/stored-values.ts';
import { startingReference } from '../domain/link-choice.ts';
import type { Part } from '../domain/tree.ts';
import { listedCatalogue, useCatalogueStanding } from './catalogue-standing.ts';
import { pageOf, useLearnName, useLinked } from './linked-naming.ts';
import { useDestinations } from './use-destinations.ts';
import type { ControlProps } from './PartFormTypes.ts';

/** A reference of a part that is no item starts with the first thing of its sort, whatever the bar already leads to. */
const NO_BAR: readonly Part[] = [];

interface Target {
    readonly label: string;
    readonly name: string;
    readonly reference: StoredObject;
    readonly active: boolean;
}

const pickers: ReadonlyMap<string, { label: string; list: (catalogue: Catalogue) => readonly Target[] }> = new Map([
    [CATEGORY_REFERENCE_KIND, {
        label: 'editor.form.category',
        list: (catalogue: Catalogue) => catalogueRows(catalogue).categories.map((row) => ({ ...row, label: row.nested })),
    }],
    [PAGE_REFERENCE_KIND, {
        label: 'editor.form.page',
        list: (catalogue: Catalogue) => catalogueRows(catalogue).pages.map((row) => ({ ...row, name: row.label })),
    }],
]);

const labels: ReadonlyMap<string, string> = new Map([
    [NO_REFERENCE_KIND, 'editor.form.nowhere'], [PAGE_REFERENCE_KIND, 'editor.form.cms'],
]);

export function ReferenceControl({ id, field, value, descriptions, readOnly, onChange, onLead, Nested, control }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const linked = useLinked();
    const learn = useLearnName();
    const standing = useCatalogueStanding();
    const catalogue = listedCatalogue(standing);
    const combined = control === 'destination' && !!catalogue;
    const targets = useDestinations(combined ? catalogue : null);
    const [typed, setTyped] = useState<StoredObject | null>(null);
    const shown = typed ?? (isObject(value) ? value : null);
    const held = shown === null ? undefined : shown[REFERENCE_KIND_FIELD];
    const code = typeof held === 'string' ? held : '';
    const accepted = field.referenceKinds.length > 0 ? field.referenceKinds : descriptions.references.map((one) => one.code);
    const options: SelectOption[] = accepted.map((one) => ({ value: one, label: referenceKind(descriptions, one)?.label ?? one }));
    if (code === '') {
        options.unshift({ value: '', label: translator.t('editor.form.unset') });
    } else if (!accepted.includes(code)) {
        options.push({ value: code, label: code });
    }
    const picker = pickers.get(code);
    const choices = useMemo(() => picker && catalogue ? picker.list(catalogue) : [], [picker, catalogue]);
    const key = String(shown?.['id'] ?? '');
    const selected = choices.find((row) => String(row.reference['id']) === key);
    const chosenTarget = combined && picker ? code + ':' + key : code;
    const destinations = targets.filter((one) => accepted.includes(String(one.reference['k'])));
    const offered = options.filter((option) => !combined || !pickers.has(option.value)).map((option) => {
        const phrase = labels.get(option.value);

        return phrase && !(combined && option.value === NO_REFERENCE_KIND)
            ? { ...option, label: translator.t(phrase) }
            : option;
    });
    if (combined && picker && !selected) {
        offered.push({ value: chosenTarget, label: key });
    }
    const described = code === '' ? null : referenceKind(descriptions, code);
    const thing = typed === null && shown !== null ? linked(shown) : null;
    const settle = (next: StoredObject): void => {
        if (isComplete(descriptions, field, next)) {
            setTyped(null);
            onChange(next);
        } else {
            setTyped(next);
        }
    };

    return (
        <div class="mega-menu-editor__reference">
            <SelectInput
                id={id}
                value={chosenTarget}
                options={[...destinations, ...offered]}
                width="full"
                onChange={(chosen) => {
                    const target = destinations.find((row) => row.value === chosen);
                    if (target) {
                        settle(target.reference);
                    } else if (chosen !== '' && chosen !== chosenTarget && !onLead?.(chosen)) {
                        settle(startingReference(descriptions, catalogue, NO_BAR, chosen) ?? { [REFERENCE_KIND_FIELD]: chosen });
                    }
                }}
            />
            {!combined && picker && standing.kind !== 'none' ? (
                <FieldRow controlId={id + '-id'} label={translator.t(picker.label)} helpPlacement="below">
                    <SelectInput
                        id={id + '-id'} width="full" disabled={!catalogue} value={key}
                        options={[
                            ...(selected ? [] : [{ value: key, label: thing?.name || key || translator.t('editor.block.choose') }]),
                            ...choices.map((row) => ({
                                value: String(row.reference['id']),
                                label: row.active ? row.label : row.label + ' (' + translator.t('editor.add.tag.off') + ')',
                            })),
                        ]}
                        onChange={(chosen) => {
                            const row = choices.find((one) => String(one.reference['id']) === chosen);
                            if (row) {
                                learn(row.reference, row.name);
                                settle(row.reference);
                            }
                        }}
                    />
                    {standing.kind === 'loading' && <span class="hui-field__help">{translator.t('editor.add.catalogue.loading')}</span>}
                    {standing.kind === 'failed' && <span class="hui-field__help" role="alert">{translator.t('editor.form.catalogue.failed')}</span>}
                </FieldRow>
            ) : null}
            {described === null || shown === null ? null : described.fields.filter(
                (sub) => !(picker && standing.kind !== 'none' && sub.name === 'id')
            ).map((sub) => (
                <Nested
                    key={sub.name}
                    id={`${id}-${sub.name}`}
                    {...(code === ADDRESS_REFERENCE_KIND && sub.name === ADDRESS_FIELD
                        ? { field: { ...sub, label: translator.t('editor.form.address') }, control: 'address' }
                        : { field: sub })}
                    value={shown[sub.name]}
                    descriptions={descriptions}
                    readOnly={readOnly}
                    onChange={(next) => settle({ ...shown, [sub.name]: next })}
                />
            ))}
            {selected?.active === false && code === PAGE_REFERENCE_KIND ? (
                <MessageStrip tone="warning">{translator.t('editor.form.inactive')}</MessageStrip>
            ) : combined || !thing || (thing.address === null && thing.products === null) ? null : (
                <p class="hui-field__help">
                    {[
                        ...(thing.address === null ? [] : [pageOf(thing.address)]),
                        ...(thing.products === null ? [] : [translator.tn('editor.form.reference.products', thing.products)]),
                    ].join(' · ')}
                </p>
            )}
            {typed === null ? null : <p class="hui-field__help">{translator.t('editor.form.reference.incomplete')}</p>}
        </div>
    );
}
