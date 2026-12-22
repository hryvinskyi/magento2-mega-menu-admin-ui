/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where a menu is edited: the editor's address the page's document gives, with the menu's id appended as a query (the
 * admin's secret key covers the path only). The page knows nothing else of the editor; none when the document gave
 * no address, because the admin's role may not open it.
 */
import { addressOf } from '@hryvinskyi/admin-ui';
import type { MenusData } from './model.ts';

export function editorAddress(data: Pick<MenusData, 'editor'>, menuId: number): string | null {
    return data.editor === null ? null : addressOf(data.editor, new Map([['id', String(menuId)]]));
}

export function menuAddress(address: string | null, menuId: number): string | null {
    return address === null ? null : addressOf(address, new Map([['menu', String(menuId)]]));
}
