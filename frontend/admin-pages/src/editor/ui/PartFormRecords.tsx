/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The controls of a field that holds an object with fields of its own (a record), and of one that holds a list of
 * them, each identified by one of its fields (records).
 *
 * The fields of a record are the field's own description, drawn the way every other field is. A record that is not
 * whole — a required field of it still empty — stays in the control and the part keeps what it had; an entry of a list
 * is added to it once whole, and taken out with its button.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Button, fieldIds, usePage } from '@hryvinskyi/admin-ui';
import { isObject, wholeFields } from '../domain/field-values.ts';
import type { Descriptions, FieldDescription } from '../domain/kind-descriptions.ts';
import { sameStored, type StoredObject } from '../domain/stored-values.ts';
import type { ControlProps, NestedProps } from './PartFormTypes.ts';

interface RecordFieldsProps {
    readonly id: string;
    readonly fields: readonly FieldDescription[];
    readonly value: StoredObject | undefined;
    readonly descriptions: Descriptions;
    readonly readOnly: boolean;
    readonly Nested: ControlProps['Nested'];
    /** Told the record each time it is whole. */
    readonly onWhole: (record: StoredObject) => void;
}

/** The fields of one record, holding what is typed in them until the record is whole. */
function RecordFields({ id, fields, value, descriptions, readOnly, Nested, onWhole }: RecordFieldsProps): JSX.Element {
    const [typed, setTyped] = useState<StoredObject | null>(null);
    const shown = typed ?? value ?? {};

    return (
        <div class="mega-menu-editor__nested">
            {fields.map((field) => {
                const props: NestedProps = {
                    id: `${id}-${field.name}`,
                    field,
                    value: shown[field.name],
                    descriptions,
                    readOnly,
                    onChange: (next) => {
                        const record = { ...shown, [field.name]: next };
                        if (wholeFields(descriptions, fields, record)) {
                            setTyped(null);
                            onWhole(record);
                        } else {
                            setTyped(record);
                        }
                    },
                };

                return <Nested key={field.name} {...props} />;
            })}
        </div>
    );
}

export function RecordControl({ id, field, value, descriptions, readOnly, onChange, Nested }: ControlProps): JSX.Element {
    return (
        <div role="group" aria-labelledby={fieldIds(id).label}>
            <RecordFields
                id={id}
                fields={field.fields}
                value={isObject(value) ? value : undefined}
                descriptions={descriptions}
                readOnly={readOnly}
                Nested={Nested}
                onWhole={onChange}
            />
        </div>
    );
}

export function RecordsControl({ id, field, value, descriptions, readOnly, onChange, Nested }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const list = Array.isArray(value) ? value : [];
    const key = field.keyField;
    const named = (entry: StoredObject): boolean =>
        key !== null && list.some((held) => isObject(held) && sameStored(held[key] ?? null, entry[key] ?? null));

    return (
        <div role="group" aria-labelledby={fieldIds(id).label} class="mega-menu-editor__records">
            {list.length === 0 ? <p class="mega-menu-editor__nothing">{translator.t('editor.form.records.empty')}</p> : null}
            {list.map((entry, index) => (isObject(entry) ? (
                <div key={index} class="mega-menu-editor__record">
                    <RecordFields
                        id={`${id}-${index}`}
                        fields={field.fields}
                        value={entry}
                        descriptions={descriptions}
                        readOnly={readOnly}
                        Nested={Nested}
                        onWhole={(next) => onChange(list.map((held, at) => (at === index ? next : held)))}
                    />
                    {readOnly ? null : (
                        <Button
                            variant="tertiary"
                            icon="delete"
                            onClick={() => onChange(list.filter((_held, at) => at !== index))}
                        >
                            {translator.t('editor.form.records.remove')}
                        </Button>
                    )}
                </div>
            ) : null))}
            {readOnly ? null : (
                <div class="mega-menu-editor__record mega-menu-editor__record--new">
                    <p class="hui-field__help">{translator.t('editor.form.records.add')}</p>
                    <RecordFields
                        key={list.length}
                        id={`${id}-new`}
                        fields={field.fields}
                        value={undefined}
                        descriptions={descriptions}
                        readOnly={false}
                        Nested={Nested}
                        onWhole={(next) => {
                            if (!named(next)) {
                                onChange([...list, next]);
                            }
                        }}
                    />
                </div>
            )}
        </div>
    );
}
