/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's document: the module's frame, the page's phrases, the addresses of the endpoints of the menu
 * being edited (`load`, `save`, `publish`, `search`, and `group` with `groupLinks` for one category group), and the
 * page's own facts — which menu is open, which draft of it is edited with the revision a save must name, whether this
 * admin may change it and whether they may publish it, what every kind of the shop says about itself, the signed
 * address of the preview for each store view the menu serves, and what publishing would change about the headers of
 * store views.
 *
 * Every field is read, nothing is cast: the first wrong one stops the read with the place of it, and the page shows
 * its own failure line rather than a screen that saves against a revision nobody answered. What the admin may do is
 * the document's to say and the screen's to draw from; every endpoint asks the admin's permission again, so nothing
 * here decides anything.
 */
import {
    at,
    bool,
    filledText,
    items,
    nullable,
    parsePageDocument,
    record,
    text,
    wholeNumber,
    type PageDocument,
} from '@hryvinskyi/admin-ui';
import type { StorePreview } from '../application/preview.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { parseDescriptions } from './described-kinds.ts';

export type EditorEndpointName = 'load' | 'save' | 'publish' | 'search' | 'group' | 'groupLinks';

/** The menu the editor is open on. */
export interface EditorMenu {
    readonly id: number;
    /** The identifier a widget or a layout refers to the menu by. */
    readonly code: string;
    readonly name: string;
    /** The store views the menu is edited for, in the shop's order. */
    readonly storeIds: readonly number[];
}

/** The version being edited, and the revision a save of it must name. */
export interface EditorDraft {
    readonly version: number;
    readonly revision: number;
}

/**
 * One store view whose header would show this menu once the draft is published, and the menu that shows in that
 * header now and therefore loses it.
 */
export interface HeaderTakeover {
    readonly storeId: number;
    /** The menu that loses the header; null when no other menu holds it. */
    readonly heldBy: { readonly id: number; readonly name: string } | null;
}

/** What the editor's screen is drawn from. */
export interface EditorFacts {
    readonly menu: EditorMenu;
    readonly draft: EditorDraft;
    /** Whether this admin may change the menu. */
    readonly mayChange: boolean;
    /** Whether this admin may make the menu's draft live. */
    readonly mayPublish: boolean;
    readonly descriptions: Descriptions;
    /** The signed address of the preview for each store view the menu serves; none when the shop has no preview. */
    readonly previews: readonly StorePreview[];
    /** The headers publishing the menu would take; none when publishing it changes no store view's header. */
    readonly headers: readonly HeaderTakeover[];
}

export type EditorDocument = PageDocument<EditorEndpointName, never, EditorFacts>;

const editorMenu = (value: unknown, path: string): EditorMenu => {
    const fields = record(value, path);

    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        code: filledText(fields['code'], at(path, 'code')),
        name: text(fields['name'], at(path, 'name')),
        storeIds: items(fields['storeIds'], at(path, 'storeIds'), wholeNumber),
    };
};

const editorDraft = (value: unknown, path: string): EditorDraft => {
    const fields = record(value, path);

    return {
        version: wholeNumber(fields['version'], at(path, 'version')),
        revision: wholeNumber(fields['revision'], at(path, 'revision')),
    };
};

/** Whether the admin may do one thing with the menu, as the document says it. */
const may = (value: unknown, path: string, name: 'change' | 'publish'): boolean =>
    bool(record(value, path)[name], at(path, name));

/** The menu that holds a header now, as the document names it. */
const namedMenu = (value: unknown, path: string): { readonly id: number; readonly name: string } => {
    const fields = record(value, path);

    return { id: wholeNumber(fields['id'], at(path, 'id')), name: text(fields['name'], at(path, 'name')) };
};

const headerTakeover = (value: unknown, path: string): HeaderTakeover => {
    const fields = record(value, path);

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        heldBy: nullable(fields['heldBy'], at(path, 'heldBy'), namedMenu),
    };
};

const storePreview = (value: unknown, path: string): StorePreview => {
    const fields = record(value, path);

    return {
        storeId: wholeNumber(fields['storeId'], at(path, 'storeId')),
        address: filledText(fields['address'], at(path, 'address')),
    };
};

export function parseEditorFacts(value: unknown, path: string): EditorFacts {
    const fields = record(value, path);

    return {
        menu: editorMenu(fields['menu'], at(path, 'menu')),
        draft: editorDraft(fields['draft'], at(path, 'draft')),
        mayChange: may(fields['may'], at(path, 'may'), 'change'),
        mayPublish: may(fields['may'], at(path, 'may'), 'publish'),
        descriptions: parseDescriptions(value, path),
        previews: items(fields['previews'], at(path, 'previews'), storePreview),
        headers: items(fields['headers'], at(path, 'headers'), headerTakeover),
    };
}

export const parseEditorDocument = (value: unknown): EditorDocument => parsePageDocument(value, {
    urls: ['load', 'save', 'publish', 'search', 'group', 'groupLinks'],
    permissions: [],
    data: parseEditorFacts,
});
