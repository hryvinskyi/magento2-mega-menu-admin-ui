/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Reads what the import addresses answer, and writes the choices they take:
 *
 * - a preview: `{"menus": [{name, code, versions, bar, withSubmenu, links, found}], "missing": [{key, kind, label,
 *   usedIn, address}], "shop", "exported"}` (the host and the worded day the file was exported, '' when unknown), or the refusal of a file that is not a menu export `{"refused": "not_export", "firstMember"}`
 *   or of an export with a fault `{"refused": "invalid", "path"}`;
 * - an import: the page's fresh document under `document` with the menus created `{name, versions}` and the links that
 *   arrived, or a refusal `{"refused", "identifier"?}`, its identifier '' when it names none;
 * - a choice on the wire: `leave_out` or `keep_address`.
 *
 * The only file that knows those shapes; nothing is cast, and the first wrong value throws a `ContractError` naming its
 * path. What a file's member or path says is kept as text: the page prints it, never interprets it.
 */
import { at, filledText, items, oneOf, optional, record, text, wholeNumber, type Fields } from '@hryvinskyi/admin-ui';
import type { ImportAnswer, PreviewAnswer } from '../application/ports.ts';
import {
    LINK_KINDS,
    type Choices,
    type ImportedMenu,
    type ImportRefusal,
    type LinkChoice,
    type MissingLink,
} from '../domain/menu-import.ts';
import type { ImportedName } from '../domain/row-actions.ts';
import { parseMenusData } from './menus-data.ts';

const PATH = '$';

/** Each choice as the engine's code. */
const WIRE_CHOICES = { leaveOut: 'leave_out', keepAddress: 'keep_address' } as const satisfies Readonly<Record<LinkChoice, string>>;

type PreviewRefusalCode = 'not_export' | 'invalid';
const PREVIEW_REFUSAL_CODES: readonly PreviewRefusalCode[] = Object.freeze(['not_export', 'invalid']);

/** Each refusal of a file by its code, read from the answer's other members. */
const PREVIEW_REFUSALS: { readonly [C in PreviewRefusalCode]: (fields: Fields) => ImportRefusal<'notExport' | 'invalid'> } = {
    not_export: (fields) => ({ code: 'notExport', firstMember: text(fields['firstMember'], at(PATH, 'firstMember')) }),
    invalid: (fields) => ({ code: 'invalid', path: text(fields['path'], at(PATH, 'path')) }),
};

function importedMenu(value: unknown, path: string): ImportedMenu {
    const fields = record(value, path);
    return {
        name: filledText(fields['name'], at(path, 'name')),
        code: text(fields['code'], at(path, 'code')),
        versions: items(fields['versions'], at(path, 'versions'), filledText),
        bar: wholeNumber(fields['bar'], at(path, 'bar')),
        withSubmenu: wholeNumber(fields['withSubmenu'], at(path, 'withSubmenu')),
        links: wholeNumber(fields['links'], at(path, 'links')),
        found: wholeNumber(fields['found'], at(path, 'found')),
    };
}

function missingLink(value: unknown, path: string): MissingLink {
    const fields = record(value, path);
    return {
        key: filledText(fields['key'], at(path, 'key')),
        kind: oneOf(LINK_KINDS, fields['kind'], at(path, 'kind')),
        label: text(fields['label'], at(path, 'label')),
        usedIn: items(fields['usedIn'], at(path, 'usedIn'), text),
        address: text(fields['address'], at(path, 'address')),
    };
}

/** What the server read in a file, or why it is no file to import. */
export function parsePreview(value: unknown): PreviewAnswer {
    const fields = record(value, PATH);
    if ('refused' in fields) {
        return { kind: 'refused', refusal: PREVIEW_REFUSALS[oneOf(PREVIEW_REFUSAL_CODES, fields['refused'], at(PATH, 'refused'))](fields) };
    }
    return {
        kind: 'previewed',
        preview: {
            menus: items(fields['menus'], at(PATH, 'menus'), importedMenu),
            missing: items(fields['missing'], at(PATH, 'missing'), missingLink),
            shop: text(fields['shop'], at(PATH, 'shop')),
            exported: text(fields['exported'], at(PATH, 'exported')),
        },
    };
}

function importedName(value: unknown, path: string): ImportedName {
    const fields = record(value, path);
    return { name: filledText(fields['name'], at(path, 'name')), versions: wholeNumber(fields['versions'], at(path, 'versions')) };
}

/** What an import did, with the fresh document, or the refusal. */
export function parseImported(value: unknown): ImportAnswer {
    const fields = record(value, PATH);
    if ('refused' in fields) {
        return {
            kind: 'refused',
            refusal: filledText(fields['refused'], at(PATH, 'refused')),
            identifier: optional(fields, 'identifier', PATH, text) ?? '',
        };
    }
    return {
        kind: 'done',
        data: parseMenusData(fields['document'], at(PATH, 'document')),
        menus: items(fields['menus'], at(PATH, 'menus'), importedName),
        links: wholeNumber(fields['links'], at(PATH, 'links')),
    };
}

/** The choices as the import address takes them, by the link's key. */
export const wireChoices = (choices: Choices): Readonly<Record<string, string>> =>
    Object.fromEntries(Object.entries(choices).map(([key, choice]) => [key, WIRE_CHOICES[choice]]));
