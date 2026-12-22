/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a value typed into a part's form may be before the model is given it: a title kept per store view, a whole
 * number inside its limits, a text inside its length, and whether a value of any type of field is whole enough to be
 * written at all.
 *
 * The form holds only what is being typed; a value that is not yet whole stays in the form and the part keeps what it
 * had, so a draft that is saved never holds a half-made reference or a number outside its range. The limits come from
 * the field's own description. The engine checks every one of them again when the draft is saved.
 */
import { phrase, type Phrase } from '@hryvinskyi/admin-ui';
import { hexColour } from './hex.ts';
import { referenceKind, type Descriptions, type FieldDescription, type FieldType } from './kind-descriptions.ts';
import { shownPictureOf } from './shown-picture.ts';
import { REFERENCE_KIND_FIELD, type StoredObject, type StoredValue } from './stored-values.ts';

/** The store view code a title is kept under for every store view that has none of its own. */
export const DEFAULT_STORE_VIEW = '*';

const WHOLE_NUMBER = /^-?\d+$/;

/** Whether a stored value is an object of fields. */
export const isObject = (value: StoredValue | undefined): value is StoredObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

/** The title kept for one store view; empty when it has none. */
export function titleOf(value: StoredValue | undefined, code: string): string {
    const text = isObject(value) ? value[code] : undefined;

    return typeof text === 'string' ? text : '';
}

/**
 * The titles with the one of `code` set to `text`, every other entry as it was. An empty text takes the store view
 * back to the fallback — the name of what the part leads to — by leaving it out, not by keeping an empty title.
 */
export function withTitle(value: StoredValue | undefined, code: string, text: string): StoredObject {
    const kept = isObject(value) ? value : {};
    if (text === '') {
        return Object.fromEntries(Object.entries(kept).filter(([held]) => held !== code));
    }

    return { ...kept, [code]: text };
}

/** Why a text may not be written into a field; null when it may. */
export function textProblem(field: FieldDescription, text: string): Phrase | null {
    if (field.required && text === '') {
        return phrase('editor.form.problem.required');
    }
    if (field.maxLength !== null && [...text].length > field.maxLength) {
        return phrase('editor.form.problem.tooLong', field.maxLength);
    }

    return null;
}

/** A number as typed: the number, or why none can be written — no reason at all for an optional field left empty. */
export type NumberReading =
    | { readonly ok: true; readonly value: number }
    | { readonly ok: false; readonly problem: Phrase | null };

export function readNumber(field: FieldDescription, typed: string): NumberReading {
    const text = typed.trim();
    if (text === '') {
        return { ok: false, problem: field.required ? phrase('editor.form.problem.required') : null };
    }
    if (!WHOLE_NUMBER.test(text)) {
        return { ok: false, problem: phrase('editor.form.problem.notNumber') };
    }
    const value = Number(text);
    if (field.minimum !== null && value < field.minimum) {
        return { ok: false, problem: phrase('editor.form.problem.belowMinimum', field.minimum) };
    }
    if (field.maximum !== null && value > field.maximum) {
        return { ok: false, problem: phrase('editor.form.problem.aboveMaximum', field.maximum) };
    }

    return { ok: true, value };
}

type Whole = (descriptions: Descriptions, field: FieldDescription, value: StoredValue) => boolean;

/** Whether an object holds every field of `fields` whole. */
export const wholeFields = (descriptions: Descriptions, fields: readonly FieldDescription[], value: StoredObject): boolean =>
    fields.every((field) => isComplete(descriptions, field, value[field.name]));

/** One answer for each type of field: the set is the engine's, so a type left out does not compile. */
const wholeByType: { readonly [T in FieldType]: Whole } = {
    text: (_descriptions, field, value) => typeof value === 'string' && textProblem(field, value) === null,
    flag: (_descriptions, _field, value) => typeof value === 'boolean',
    number: (_descriptions, field, value) => typeof value === 'number' && readNumber(field, String(value)).ok,
    choice: (_descriptions, field, value) =>
        typeof value === 'string' && (field.choices.length === 0 || field.choices.some((choice) => choice.value === value)),
    titles: (_descriptions, _field, value) => isObject(value),
    reference: (descriptions, field, value) => {
        const kind = isObject(value) ? value[REFERENCE_KIND_FIELD] : undefined;
        if (!isObject(value) || typeof kind !== 'string') {
            return false;
        }
        if (field.referenceKinds.length > 0 && !field.referenceKinds.includes(kind)) {
            return false;
        }
        const described = referenceKind(descriptions, kind);

        return described === null || wholeFields(descriptions, described.fields, value);
    },
    rule: () => true,
    screens: () => true,
    widths: () => true,
    record: (descriptions, field, value) => isObject(value) && wholeFields(descriptions, field.fields, value),
    records: (descriptions, field, value) =>
        Array.isArray(value) && value.every((entry) => isObject(entry) && wholeFields(descriptions, field.fields, entry)),
    colour: (_descriptions, _field, value) => typeof value === 'string' && hexColour(value) !== null,
    icon: (_descriptions, field, value) =>
        typeof value === 'string' && (field.choices.length === 0 || field.choices.some((choice) => choice.value === value)),
    picture: (_descriptions, _field, value) => typeof value === 'string' && value !== '',
    shownPicture: (_descriptions, _field, value) => shownPictureOf(value) !== null,
};

/**
 * Whether a value may be written into `field`: whole by its type, or absent from a field that is not required.
 * The values of a display rule, of screens and of widths are carried as they are, whatever they hold.
 */
export function isComplete(descriptions: Descriptions, field: FieldDescription, value: StoredValue | undefined): boolean {
    if (value === undefined) {
        return !field.required;
    }

    return wholeByType[field.type](descriptions, field, value);
}
