/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page's document: the module's frame, the page's phrases, the addresses it reads its menus from again
 * (`content`) and their drafts' bars (`bars`), acts on a menu through (`create`, `rename`, `duplicate`, `delete`) and moves menus between shops through
 * (`export`, `importPreview`, `importCommit`), and whether the admin may change menus (`menus`), which the page needs
 * while its list is not there to say so. The page's data is handed on unread: the page reads it itself, so menus that
 * do not read as its document show as a list that could not be loaded, under the module's frame, rather than as a page
 * that could not start.
 */
import { isRecord, parsePageDocument, type PageDocument } from '@hryvinskyi/admin-ui';
import type { ServedStore } from '../domain/model.ts';
import { parseUnavailable } from './menus-data.ts';

export type MenusEndpointName =
    | 'content'
    | 'bars'
    | 'create'
    | 'rename'
    | 'duplicate'
    | 'delete'
    | 'export'
    | 'importPreview'
    | 'importCommit';

export type MenusPermission = 'menus';

/** The page's data, still unread. */
export type MenusDocument = PageDocument<MenusEndpointName, MenusPermission, unknown>;

const unread = (value: unknown): unknown => value;

export const parseMenusDocument = (value: unknown): MenusDocument => parsePageDocument(value, {
    urls: ['content', 'bars', 'create', 'rename', 'duplicate', 'delete', 'export', 'importPreview', 'importCommit'],
    permissions: ['menus'],
    data: unread,
});

/**
 * The shop's store views as the page names them while its menus are not there: with their themes when the page was
 * printed without its menus, which is the only time it starts without them; by name otherwise.
 */
export function storeViewsOf(document: Pick<MenusDocument, 'data' | 'stores'>): readonly ServedStore[] {
    const printed = isRecord(document.data) && document.data['unavailable'] === true
        ? parseUnavailable(document.data, '$')
        : [];
    return printed.length > 0 ? printed : document.stores.map(({ id, name }) => ({ id, name, theme: null }));
}
