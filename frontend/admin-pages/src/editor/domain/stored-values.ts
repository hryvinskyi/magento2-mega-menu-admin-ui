/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The fields of a part as they are stored: plain data read from the document the server sends, with the place of each
 * value in that document, so a value no stored document can hold is refused rather than taken on trust.
 *
 * A field is kept exactly as it arrived, whatever it holds: the editor writes the one field a person edits and carries
 * every other one, which is how a part no form of the screen knows comes back from a save unchanged.
 */

/** The field of a reference that names its kind, as the stored form writes it. */
export const REFERENCE_KIND_FIELD = 'k';

/** Anything one field of a part may hold. */
export type StoredValue = string | number | boolean | null | readonly StoredValue[] | StoredObject;

/** An object of fields: a part's own fields, a reference, one record of a list. */
export interface StoredObject {
    readonly [field: string]: StoredValue;
}

/** The members of an object as it arrived, before anything is read. */
export type Fields = Readonly<Record<string, unknown>>;

/** Whether a value that arrived is an object: neither a list nor nothing. */
export const isFields = (value: unknown): value is Fields =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether a stored value is an object of fields. */
const isStoredObject = (value: StoredValue): value is StoredObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** The place of a field below `path`, as the engine names a place in the document. */
export const at = (path: string, field: string): string => (path === '' ? field : `${path}.${field}`);

/** The place of the entry standing at `index` of the list at `path`. */
export const atIndex = (path: string, index: number): string => `${path}[${index}]`;

/** A value read as the stored form holds it, or the place of the first value no stored document can hold. */
export type ReadValue =
    | { readonly ok: true; readonly value: StoredValue }
    | { readonly ok: false; readonly path: string };

/** Read one value of the document, and everything inside it, as stored fields. */
export function readStored(value: unknown, path: string): ReadValue {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') {
        return { ok: true, value };
    }
    if (typeof value === 'number') {
        return Number.isFinite(value) ? { ok: true, value } : { ok: false, path };
    }
    if (Array.isArray(value)) {
        const entries: readonly unknown[] = value;
        const read: StoredValue[] = [];
        for (const [index, entry] of entries.entries()) {
            const item = readStored(entry, atIndex(path, index));
            if (!item.ok) {
                return item;
            }
            read.push(item.value);
        }

        return { ok: true, value: read };
    }
    if (!isFields(value)) {
        return { ok: false, path };
    }
    const read: Record<string, StoredValue> = {};
    for (const [field, member] of Object.entries(value)) {
        const inside = readStored(member, at(path, field));
        if (!inside.ok) {
            return inside;
        }
        read[field] = inside.value;
    }

    return { ok: true, value: read };
}

/** Whether two stored values are the same value, field by field and entry by entry. */
export function sameStored(one: StoredValue, other: StoredValue): boolean {
    if (one === other) {
        return true;
    }
    if (Array.isArray(one) && Array.isArray(other)) {
        if (one.length !== other.length) {
            return false;
        }
        for (let index = 0; index < one.length; index += 1) {
            const left = one[index];
            const right = other[index];
            if (left === undefined || right === undefined || !sameStored(left, right)) {
                return false;
            }
        }

        return true;
    }
    if (!isStoredObject(one) || !isStoredObject(other)) {
        return false;
    }
    const fields = Object.keys(one);
    if (fields.length !== Object.keys(other).length) {
        return false;
    }
    for (const field of fields) {
        const left = one[field];
        const right = other[field];
        if (left === undefined || right === undefined || !sameStored(left, right)) {
            return false;
        }
    }

    return true;
}

/** The text a field holds; null when the fields do not have it, or hold something other than a text. */
export function textOf(values: StoredObject, field: string): string | null {
    const value = values[field];

    return typeof value === 'string' ? value : null;
}

/** The fields with `field` set to `value`, every other field as it was and in the place it was. */
export const withField = (values: StoredObject, field: string, value: StoredValue): StoredObject =>
    ({ ...values, [field]: value });
