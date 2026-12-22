/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Reads what an action on a menu answers: `{"refused", "identifier"}` when the server refused it, otherwise the page's
 * fresh document under `document` with what the action adds — the new menu's `id` for a create or a copy, the names
 * of the store views that went back to the theme's own menu (`stores`) for a delete. The two are told apart by their
 * shape; the first wrong value throws a `ContractError` naming its path.
 */
import { at, bool, filledText, items, record, text, wholeNumber, type Fields } from '@hryvinskyi/admin-ui';
import type { WriteAnswer, WriteRefused } from '../application/ports.ts';
import { parseMenusData } from './menus-data.ts';

const PATH = '$';

/** A refusal, when the answer is one. */
function refusalOf(fields: Fields): WriteRefused | null {
    if (!('refused' in fields)) {
        return null;
    }
    return {
        kind: 'refused',
        refusal: filledText(fields['refused'], at(PATH, 'refused')),
        identifier: text(fields['identifier'], at(PATH, 'identifier')),
    };
}

/** The answer read as a refusal, or as the fresh document with what `extra` reads of the rest. */
function answerOf<T>(value: unknown, extra: (fields: Fields) => T): WriteAnswer<T> {
    const fields = record(value, PATH);
    const refused = refusalOf(fields);
    if (refused !== null) {
        return refused;
    }
    return { kind: 'done', data: parseMenusData(fields['document'], at(PATH, 'document')), ...extra(fields) };
}

/** A create or a copy: the new menu's id. */
export const parseCreated = (value: unknown): WriteAnswer<{ readonly id: number; readonly queued?: boolean }> =>
    answerOf(value, (fields) => ({
        id: wholeNumber(fields['id'], at(PATH, 'id')),
        ...('queued' in fields ? { queued: bool(fields['queued'], at(PATH, 'queued')) } : {}),
    }));

/** A rename: the document alone. */
export const parseRenamed = (value: unknown): WriteAnswer => answerOf(value, () => ({}));

/** A delete: the store views whose header went back to the theme's own menu. */
export const parseDeleted = (value: unknown): WriteAnswer<{ readonly stores: readonly string[] }> =>
    answerOf(value, (fields) => ({ stores: items(fields['stores'], at(PATH, 'stores'), filledText) }));
