/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part of a list is called, and the words each list is drawn with.
 *
 * A part is called by its own title; a part with none is called by what its kind is called and its place among its
 * siblings, so two columns, or two blocks of one kind, are told apart. The words of a list are a table over the
 * places the screen lists, so a place added to the closed set cannot be left without them.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { ListedPlace } from '../domain/blocks.ts';
import { partKind, type Descriptions } from '../domain/kind-descriptions.ts';
import { locate, type Part } from '../domain/tree.ts';
import { partTitle } from './tree-layout.ts';

/** The phrases a list is drawn with. */
export interface ListWords {
    /** What the list is called. */
    readonly title: string;
    /** What adding to it is called. */
    readonly add: string;
    /** What is said under the list's title; null when nothing is. */
    readonly note: string | null;
}

export const LIST_WORDS: { readonly [P in ListedPlace]: ListWords } = {
    panel: { title: 'editor.blocks.title.panel', add: 'editor.blocks.add.panel', note: 'editor.blocks.note.panel' },
    column: { title: 'editor.blocks.title.column', add: 'editor.blocks.add.column', note: null },
};

/** What the part is called, given its place among its siblings counted from 1. */
export function nameAt(descriptions: Descriptions, part: Part, position: number, words: Translator): string {
    return partTitle(descriptions, part)
        ?? words.t('editor.blocks.numbered', partKind(descriptions, part.kind)?.label ?? part.kind, position);
}

/** What the part is called, wherever it stands in the tree. */
export const nameInTree = (
    descriptions: Descriptions,
    parts: readonly Part[],
    part: Part,
    words: Translator
): string => nameAt(descriptions, part, (locate(parts, part.id)?.index ?? 0) + 1, words);
