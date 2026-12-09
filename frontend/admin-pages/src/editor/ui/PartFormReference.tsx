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
import { useState } from 'preact/hooks';
import { SelectInput, usePage, type SelectOption } from '@hryvinskyi/admin-ui';
import { isComplete, isObject } from '../domain/field-values.ts';
import { referenceKind } from '../domain/kind-descriptions.ts';
import { REFERENCE_KIND_FIELD, type StoredObject } from '../domain/stored-values.ts';
import type { ControlProps } from './PartFormTypes.ts';

export function ReferenceControl({ id, field, value, descriptions, readOnly, onChange, Nested }: ControlProps): JSX.Element {
    const { translator } = usePage();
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
    const described = code === '' ? null : referenceKind(descriptions, code);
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
                value={code}
                options={options}
                disabled={readOnly}
                width="full"
                onChange={(chosen) => {
                    if (chosen !== '' && chosen !== code) {
                        settle({ [REFERENCE_KIND_FIELD]: chosen });
                    }
                }}
            />
            {described === null || shown === null ? null : described.fields.map((sub) => (
                <Nested
                    key={sub.name}
                    id={`${id}-${sub.name}`}
                    field={sub}
                    value={shown[sub.name]}
                    descriptions={descriptions}
                    readOnly={readOnly}
                    onChange={(next) => settle({ ...shown, [sub.name]: next })}
                />
            ))}
            {typed === null ? null : <p class="hui-field__help">{translator.t('editor.form.reference.incomplete')}</p>}
        </div>
    );
}
