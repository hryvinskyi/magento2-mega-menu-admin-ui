/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the line under the preview says a click in it does: on Design it designs the part clicked, anywhere else it
 * opens the part's settings, and either way a part already picked is the one outlined.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { EditorTab } from '../application/editor-state.ts';
import { previewNote } from './preview-note.ts';

describe('the line under the preview', () => {
    const rows: readonly (readonly [EditorTab, boolean, string])[] = [
        ['items', false, 'editor.preview.note.itemsNone'],
        ['items', true, 'editor.preview.note.itemsPart'],
        ['design', false, 'editor.preview.note.designMenu'],
        ['design', true, 'editor.preview.note.designPart'],
        ['place', false, 'editor.preview.note.itemsNone'],
        ['place', true, 'editor.preview.note.itemsPart'],
    ];

    for (const [tab, picked, key] of rows) {
        it(`on ${tab} with ${picked ? 'a part' : 'nothing'} picked is ${key}`, () => {
            assert.equal(previewNote(tab, picked), key);
        });
    }
});
