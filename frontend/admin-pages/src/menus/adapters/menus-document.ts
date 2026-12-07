/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page's document: the module's frame, the page's phrases, the addresses it reads its menus from again
 * (`content`), acts on a menu through (`create`, `rename`, `duplicate`, `delete`) and moves menus between shops through
 * (`export`, `importPreview`, `importCommit`), and whether the admin may change menus (`menus`), which the page needs while its list is not there to say so. The page's data is handed on unread:
 * the page reads it itself, so menus that do not read as its document show as a list that could not be loaded, under
 * the module's frame, rather than as a page that could not start.
 */
import { parsePageDocument, type PageDocument } from '@hryvinskyi/admin-ui';

export type MenusEndpointName =
    | 'content'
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
    urls: ['content', 'create', 'rename', 'duplicate', 'delete', 'export', 'importPreview', 'importCommit'],
    permissions: ['menus'],
    data: unread,
});
