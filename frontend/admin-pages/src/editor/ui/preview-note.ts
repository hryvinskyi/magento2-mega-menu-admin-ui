/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The line under the preview: what a click in it does on the tab that is open. On Design a click picks the part to
 * design by itself; on Items, and on Placement, whose pick opens the part's settings on Items, it picks the part to
 * edit.
 */
import type { EditorTab } from '../application/editor-state.ts';

/** The phrase of the line for nothing picked, and for a part picked. */
interface NoteKeys {
    readonly none: string;
    readonly part: string;
}

const ITEMS: NoteKeys = Object.freeze({ none: 'editor.preview.note.itemsNone', part: 'editor.preview.note.itemsPart' });

const NOTES = Object.freeze({
    items: ITEMS,
    design: Object.freeze({ none: 'editor.preview.note.designMenu', part: 'editor.preview.note.designPart' }),
    place: ITEMS,
} satisfies Record<EditorTab, NoteKeys>);

/** The phrase key of the line under the preview on `tab`, with a part picked or none. */
export const previewNote = (tab: EditorTab, picked: boolean): string => (picked ? NOTES[tab].part : NOTES[tab].none);
