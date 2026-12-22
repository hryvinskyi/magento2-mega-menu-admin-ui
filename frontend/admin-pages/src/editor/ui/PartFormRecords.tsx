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
 * is added to it once whole, and taken out with the control in its head; the fields of a new entry are drawn once
 * an entry is asked for.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { Button, fieldIds, usePage } from '@hryvinskyi/admin-ui';
import { isObject, wholeFields } from '../domain/field-values.ts';
import type { Descriptions, FieldDescription } from '../domain/kind-descriptions.ts';
import { sameStored, type StoredObject } from '../domain/stored-values.ts';
import { entryHead } from './PartFormEntries.ts';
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

interface EntryProps {
    readonly id: string;
    /** What the entry is about, which names its frame. */
    readonly head: string;
    readonly readOnly: boolean;
    readonly onRemove: () => void;
    readonly children: ComponentChildren;
}

/** One entry of a list: a frame whose head says what it is about and holds the control that removes it. */
function Entry({ id, head, readOnly, onRemove, children }: EntryProps): JSX.Element {
    const { translator } = usePage();
    const headId = `${id}-head`;

    return (
        <div class="mega-menu-entry" role="group" aria-labelledby={headId}>
            <div class="mega-menu-entry__head">
                <span class="mega-menu-entry__title" id={headId}>{head}</span>
                {readOnly ? null : (
                    <Button variant="quiet" icon="delete" label={translator.t('editor.form.records.remove')} onClick={onRemove} />
                )}
            </div>
            {children}
        </div>
    );
}

/**
 * A key for each entry of a list, which an entry keeps when one before it is taken out: a form of an entry holds what is
 * typed and not whole yet, and must not pass to the entry that moves into its place.
 */
function useEntryKeys(length: number): { readonly keys: readonly number[]; readonly remove: (index: number) => void } {
    const held = useRef<{ keys: number[]; next: number }>({ keys: [], next: 0 });
    const { current } = held;
    current.keys.length = Math.min(current.keys.length, length);
    while (current.keys.length < length) {
        current.keys.push(current.next);
        current.next += 1;
    }

    return { keys: current.keys, remove: (index) => void current.keys.splice(index, 1) };
}

export function RecordsControl({ id, field, value, descriptions, readOnly, onChange, Nested }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const [adding, setAdding] = useState(false);
    const list = Array.isArray(value) ? value : [];
    const { keys, remove } = useEntryKeys(list.length);
    const key = field.keyField;
    const named = (entry: StoredObject): boolean =>
        key !== null && list.some((held) => isObject(held) && sameStored(held[key] ?? null, entry[key] ?? null));

    return (
        <div role="group" aria-labelledby={fieldIds(id).label} class="mega-menu-entries">
            {list.length === 0 ? <p class="mega-menu-editor__nothing">{translator.t('editor.form.records.empty')}</p> : null}
            {list.map((entry, index) => (isObject(entry) ? (
                <Entry
                    key={keys[index]}
                    id={`${id}-${index}`}
                    head={entryHead(descriptions, field, entry) || `${field.label} ${index + 1}`}
                    readOnly={readOnly}
                    onRemove={() => {
                        remove(index);
                        onChange(list.filter((_held, at) => at !== index));
                    }}
                >
                    <RecordFields
                        id={`${id}-${index}`}
                        fields={field.fields}
                        value={entry}
                        descriptions={descriptions}
                        readOnly={readOnly}
                        Nested={Nested}
                        onWhole={(next) => onChange(list.map((held, at) => (at === index ? next : held)))}
                    />
                </Entry>
            ) : null))}
            {readOnly ? null : (
                <>
                    <Button variant="secondary" icon="add" expanded={adding} onClick={() => setAdding(!adding)}>
                        {translator.t('editor.form.records.add')}
                    </Button>
                    {adding ? (
                        <div class="mega-menu-entry mega-menu-entry--new">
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
                                        setAdding(false);
                                        onChange([...list, next]);
                                    }
                                }}
                            />
                        </div>
                    ) : null}
                </>
            )}
        </div>
    );
}
