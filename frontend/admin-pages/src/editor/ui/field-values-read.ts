/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a field holds in words, for an admin who may only look: what its control would show, with no control. A type
 * that is not here draws itself, because what it shows is more than one line.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import { onScreen, PHONE } from '../domain/column-widths.ts';
import { DEFAULT_STORE_VIEW, isObject, titleOf } from '../domain/field-values.ts';
import { isFieldType, referenceKind, type FieldType } from '../domain/kind-descriptions.ts';
import type { LinkedThings } from '../domain/linked-things.ts';
import { ADDRESS_FIELD, NO_REFERENCE_KIND } from '../domain/reference-kinds.ts';
import { REFERENCE_KIND_FIELD } from '../domain/stored-values.ts';
import type { NestedProps } from './PartFormTypes.ts';

export interface ReadingWords {
    readonly translator: Translator;
    readonly linked: LinkedThings;
    /** The store view the titles are read in. */
    readonly view: string;
}

type Reader = (field: NestedProps, words: ReadingWords) => string;

const READERS: { readonly [T in FieldType]?: Reader } = {
    text: ({ value }) => (typeof value === 'string' ? value : ''),
    number: ({ value }, { translator }) => (typeof value === 'number' ? translator.n(value) : ''),
    flag: ({ value }, { translator }) => translator.t(value === true ? 'editor.form.yes' : 'editor.form.no'),
    choice: ({ field, value }) => field.choices.find((choice) => choice.value === value)?.label ?? (typeof value === 'string' ? value : ''),
    titles: ({ value, fallback }, { view }) => titleOf(value, view) || titleOf(value, DEFAULT_STORE_VIEW) || (fallback ?? ''),
    reference: ({ value, descriptions }, { translator, linked }) => {
        if (!isObject(value)) {
            return '';
        }
        const code = String(value[REFERENCE_KIND_FIELD] ?? '');
        if (code === NO_REFERENCE_KIND) {
            return translator.t('editor.form.nowhere');
        }

        return linked(value)?.name ?? String(value[ADDRESS_FIELD] ?? referenceKind(descriptions, code)?.label ?? code);
    },
    screens: ({ value, screens }, { translator }) => screens
        ? translator.list([PHONE, ...screens.bars.map(({ name }) => name)]
            .filter((name) => onScreen(value, screens.code, name) !== true)
            .map((name) => (name === PHONE ? translator.t('editor.design.phones') : name)))
        : translator.t('editor.form.noTheme'),
};

/** The words for what a field holds, "None" for one that holds nothing; null for a type that draws itself. */
export function readValue(field: NestedProps, words: ReadingWords): string | null {
    const type: string = field.field.type;
    const reader = isFieldType(type) ? READERS[type] : undefined;

    return reader === undefined ? null : reader(field, words) || words.translator.t('editor.form.none');
}
