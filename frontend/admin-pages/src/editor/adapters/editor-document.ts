/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's document: the module's frame, the page's phrases, the addresses of the endpoints of the menu
 * being edited (`load`, `save`, `search`, and `group` with `groupLinks` for one category group), and the page's own
 * facts — which menu is open, which draft of it is edited with the
 * revision a save must name, whether this admin may change it, what every kind of the shop says about itself, and the
 * signed address of the preview for each store view the menu serves.
 *
 * Every field is read, nothing is cast: the first wrong one stops the read with the place of it, and the page shows
 * its own failure line rather than a screen that saves against a revision nobody answered. Whether the admin may
 * change the menu is the document's to say and the screen's to draw from; every endpoint asks the admin's permission
 * again, so nothing here decides anything.
 */
import { at, bool, filledText, items, parsePageDocument, record, text, wholeNumber, type PageDocument } from '@hryvinskyi/admin-ui';
import type { StorePreview } from '../application/preview.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { parseDescriptions } from './described-kinds.ts';

export type EditorEndpointName = 'load' | 'save' | 'search' | 'group' | 'groupLinks';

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

/** What the editor's screen is drawn from. */
export interface EditorFacts {
    readonly menu: EditorMenu;
    readonly draft: EditorDraft;
    /** Whether this admin may change the menu. */
    readonly mayChange: boolean;
    readonly descriptions: Descriptions;
    /** The signed address of the preview for each store view the menu serves; none when the shop has no preview. */
    readonly previews: readonly StorePreview[];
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

/** Whether the admin may change the menu, as the document says it. */
const mayChange = (value: unknown, path: string): boolean => bool(record(value, path)['change'], at(path, 'change'));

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
        mayChange: mayChange(fields['may'], at(path, 'may')),
        descriptions: parseDescriptions(value, path),
        previews: items(fields['previews'], at(path, 'previews'), storePreview),
    };
}

export const parseEditorDocument = (value: unknown): EditorDocument => parsePageDocument(value, {
    urls: ['load', 'save', 'search', 'group', 'groupLinks'],
    permissions: [],
    data: parseEditorFacts,
});
