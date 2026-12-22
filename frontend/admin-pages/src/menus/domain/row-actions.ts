/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a person does to a menu from its row, and which sentence each moment calls for: the row's states (its menu
 * open, its name being changed, a delete being confirmed), the question before a delete, whether a typed name is worth
 * sending, and the result each action reports. Every sentence is a code with its values; the page words it.
 */
import type { NameFault } from './new-menu.ts';
import { isPublished, type MenuRow, type StoreHeader } from './model.ts';

/** The one row something is happening in: its menu is open, its name is being changed, or a delete waits for a yes. */
export type RowFocus =
    | { readonly id: number; readonly mode: 'menu' }
    | { readonly id: number; readonly mode: 'renaming'; readonly name: string; readonly fault: NameFault | null }
    | { readonly id: number; readonly mode: 'confirming' };

interface DeleteQuestions {
    disabled: { readonly stores: readonly string[] };
    live: { readonly stores: readonly string[] };
    never: Record<never, never>;
    unplaced: Record<never, never>;
}

export type DeleteQuestionCode = keyof DeleteQuestions;

/**
 * The question before a menu is deleted: a published menu names the store views whose header shows it, which get the
 * theme's own menu back, or the ones that would show it if Mega Menu were switched on there; a menu never published,
 * and a published one that holds no header visitors can see (placed by hand, its header taken by another menu, or in a
 * disabled store view), change no header.
 */
export type DeleteQuestion<K extends DeleteQuestionCode = DeleteQuestionCode> =
    { [P in K]: { readonly code: P } & DeleteQuestions[P] }[K];

export function deleteQuestion(row: MenuRow, headers: readonly StoreHeader[]): DeleteQuestion {
    if (!isPublished(row)) {
        return { code: 'never' };
    }
    const assigned = headers.filter((header) => header.active && header.menu?.id === row.id);
    const stores = assigned.filter((header) => header.enabled).map((header) => header.name);
    if (assigned.length > 0 && stores.length === 0) {
        return { code: 'disabled', stores: assigned.map((header) => header.name) };
    }
    return stores.length === 0 ? { code: 'unplaced' } : { code: 'live', stores };
}

interface RenameChecks {
    send: { readonly name: string };
    same: Record<never, never>;
    fault: { readonly fault: NameFault };
}

export type RenameCheckCode = keyof RenameChecks;

/** What a name typed in place of a menu's name comes to: a new name to send, the same name, or a fault. */
export type RenameCheck<K extends RenameCheckCode = RenameCheckCode> = { [P in K]: { readonly code: P } & RenameChecks[P] }[K];

export function renameCheck(row: MenuRow, typed: string): RenameCheck {
    const name = typed.trim();
    if (name === '') {
        return { code: 'fault', fault: { code: 'nameMissing' } };
    }
    return name === row.name ? { code: 'same' } : { code: 'send', name };
}

interface ActionResults {
    created: { readonly name: string };
    queued: { readonly name: string; readonly review: string | null };
    copied: { readonly name: string };
    copiedDraft: { readonly name: string };
    renamed: { readonly name: string; readonly identifier: string };
    deleted: { readonly name: string };
    deletedFrom: { readonly name: string; readonly stores: readonly string[] };
    exported: { readonly name: string; readonly file: string };
    exportedAll: { readonly count: number; readonly file: string };
    imported: { readonly name: string; readonly versions: number; readonly links: number };
    importedMany: { readonly names: readonly string[] };
}

export type ActionResultCode = keyof ActionResults;

/**
 * What an action reports once the server has done it: a menu created as a draft; copied with its live version, or
 * copied from a draft; renamed, its identifier kept; deleted, with or without store views that got the theme's own
 * menu back; exported, one menu or every one, to the file saved; imported, one menu with its versions and links, or
 * several by name.
 */
export type ActionResult<K extends ActionResultCode = ActionResultCode> = { [P in K]: { readonly code: P } & ActionResults[P] }[K];

/** A copy takes the version in effect of a published menu, and the draft of one never published. */
export const copiedResult = (source: MenuRow): ActionResult =>
    (isPublished(source) ? { code: 'copied', name: source.name } : { code: 'copiedDraft', name: source.name });

/** A deleted menu, with the store views that went back to the theme's own menu when there are any. */
export const deletedResult = (row: MenuRow, stores: readonly string[]): ActionResult =>
    (stores.length === 0 ? { code: 'deleted', name: row.name } : { code: 'deletedFrom', name: row.name, stores });

/** What a menu imported from a file is, as the server tells it: its name and how many versions it came with. */
export interface ImportedName {
    readonly name: string;
    readonly versions: number;
}

/** An import of one menu tells its versions and the links that arrived; an import of several names them. */
export const importedResult = (menus: readonly ImportedName[], links: number): ActionResult => {
    const [only, ...others] = menus;
    return only !== undefined && others.length === 0
        ? { code: 'imported', name: only.name, versions: only.versions, links }
        : { code: 'importedMany', names: menus.map((menu) => menu.name) };
};
