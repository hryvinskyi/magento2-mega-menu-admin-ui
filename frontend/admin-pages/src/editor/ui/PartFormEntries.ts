/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the head of an entry of a list of records says.
 *
 * An entry is about the thing its list's key field names. A reference reads as the kind of thing it points at and what
 * identifies it, in the order its kind describes its fields ("Category 4"); a plain value reads as itself. Where the
 * list names no key, or the entry holds nothing under it, there is nothing to say and the head is empty.
 */
import { isObject } from '../domain/field-values.ts';
import { referenceKind, type Descriptions, type FieldDescription } from '../domain/kind-descriptions.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from '../domain/stored-values.ts';

const isWritten = (value: StoredValue | undefined): value is string | number =>
    typeof value === 'string' || typeof value === 'number';

function referenceHead(descriptions: Descriptions, reference: StoredObject): string {
    const code = reference[REFERENCE_KIND_FIELD];
    if (typeof code !== 'string') {
        return '';
    }
    const kind = referenceKind(descriptions, code);
    const identifying = (kind?.fields ?? []).map((field) => reference[field.name]).filter(isWritten);

    return [kind?.label ?? code, ...identifying.map(String)].join(' ');
}

export function entryHead(descriptions: Descriptions, list: FieldDescription, entry: StoredObject): string {
    const key = list.keyField;
    const held = key === null ? undefined : entry[key];
    if (isObject(held)) {
        return referenceHead(descriptions, held);
    }

    return isWritten(held) ? String(held) : '';
}
