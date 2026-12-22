/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the Menus page asks of the server, as the page needs it. An adapter answers over the addresses of the page's
 * document and reads every answer before handing it on.
 *
 * A write answers either what it did, with the server's fresh menus, or that the server refused it, with the
 * refusal's code and the identifier it concerns ('' when none). Any other failure rejects. A write is sent once: it is
 * never repeated on its own.
 *
 * Reading a chosen file, asking for an export and saving a file are ports of their own, so a test replaces them and the
 * page's composition root gives the browser's.
 */
import type { Choices, ImportPreview, ImportRefusal } from '../domain/menu-import.ts';
import type { MenusData } from '../domain/model.ts';
import type { NewMenuRequest } from '../domain/new-menu.ts';
import type { ImportedName } from '../domain/row-actions.ts';
import type { Bar } from '../../shared/domain/fit.ts';

/** What the server refused, as its code; the page knows some codes and words the others as a failure. */
export interface WriteRefused {
    readonly kind: 'refused';
    readonly refusal: string;
    readonly identifier: string;
}

/** A write that was done, with the menus as the server has them after it and what the write adds. */
export type WriteDone<T> = { readonly kind: 'done'; readonly data: MenusData } & T;

export type WriteAnswer<T = Record<never, never>> = WriteDone<T> | WriteRefused;

/** What the server read in a file to import, or why it is not one: not a menu export, or an export with a fault. */
export type PreviewAnswer =
    | { readonly kind: 'previewed'; readonly preview: ImportPreview }
    | { readonly kind: 'refused'; readonly refusal: ImportRefusal<'notExport' | 'invalid'> };

/** An import that was done: the menus created, in the file's order, and how many links arrived with them. */
export type ImportAnswer = WriteAnswer<{ readonly menus: readonly ImportedName[]; readonly links: number }>;

export interface MenusPageClient {
    /** The menus the page was printed with; throws when they do not read as the page's document. */
    printed(): MenusData;
    /** The menus as the server has them now; rejects when the answer is anything but the page's document. */
    read(signal: AbortSignal): Promise<MenusData>;
    /** Creates a menu; answers the new menu's id. */
    create(menu: NewMenuRequest | { readonly retryId: number }, signal: AbortSignal):
        Promise<WriteAnswer<{ readonly id: number; readonly queued?: boolean }>>;
    /** Gives a menu another name; its identifier stays. */
    rename(id: number, name: string, signal: AbortSignal): Promise<WriteAnswer>;
    /** Copies a menu; answers the copy's id. */
    duplicate(id: number, signal: AbortSignal): Promise<WriteAnswer<{ readonly id: number }>>;
    /** Deletes a menu; answers the names of the store views whose header went back to the theme's own menu. */
    remove(id: number, signal: AbortSignal): Promise<WriteAnswer<{ readonly stores: readonly string[] }>>;
    /** Reads a file's text for what it holds; writes nothing. */
    previewImport(file: string, signal: AbortSignal): Promise<PreviewAnswer>;
    /** Imports a file's menus as drafts, with a choice for each link this shop does not have. */
    importMenus(file: string, choices: Choices, signal: AbortSignal): Promise<ImportAnswer>;
}

/** A menu's saved draft written whole: its bars, and how much of what only the written draft shows needs a look. */
export interface DraftBars {
    readonly id: number;
    /** One for each store view the draft is checked for, and each different one a customer group is given. */
    readonly bars: readonly Bar[];
    readonly warnings: number;
}

/** A font a bar is drawn in: its family as CSS names it, and the file that holds it. */
export interface BarFont {
    readonly fontFamily: string;
    readonly fontUrl: string | null;
    readonly weight: number;
}

/** The bars of every menu's saved draft, with the fonts to measure them in. */
export interface MenuBars {
    read(signal: AbortSignal): Promise<{ readonly menus: readonly DraftBars[]; readonly fonts: readonly BarFont[] }>;
}

/** What needs a look in a menu's draft besides what the list was drawn with. */
export interface MoreFound {
    readonly count: number;
    /** Whether a bar was counted that only a font standing in for its own says is too wide. */
    readonly estimated: boolean;
}

/** By menu id; a menu with nothing more is left out. */
export type LaterFindings = ReadonlyMap<number, MoreFound>;

/** Finds what the list could not tell when it was drawn: it takes every draft written whole, and its bars measured. */
export type FindLaterFindings = (signal: AbortSignal) => Promise<LaterFindings>;

/** A file the person chose: its name and size as the browser gives them, and its text, read when asked for. */
export interface ChosenFile {
    readonly name: string;
    readonly size: number;
    text(): Promise<string>;
}

/** An export as the server wrote it: its file name, its text, and how many menus it holds. */
export interface ExportedFile {
    readonly fileName: string;
    readonly text: string;
    readonly count: number;
}

/** The exports the server writes: one menu's, or every menu's in one file. A GET that changes nothing. */
export interface MenuExports {
    one(id: number, signal: AbortSignal): Promise<ExportedFile>;
    all(signal: AbortSignal): Promise<ExportedFile>;
}

/** Hands a file to the browser to save under its name. */
export interface Downloads {
    save(fileName: string, text: string): void;
}
