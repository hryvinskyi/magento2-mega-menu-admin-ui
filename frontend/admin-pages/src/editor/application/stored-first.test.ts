/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readOf } from '../../test/draft-fixtures.ts';
import { draftOf, editorReducer, openEditor, type DraftOnScreen } from './editor-state.ts';
import { towardsStored, type Step } from './stored-first.ts';

const stored = draftOf(editorReducer(openEditor(), readOf(treeOf(storedBar()))));
assert.ok(stored);
const changed: Partial<DraftOnScreen> = { saved: stored.tree.revision - 1 };
const failure = { kind: 'network', reason: null } as const;

const steps: readonly (readonly [string, Partial<DraftOnScreen>, Step])[] = [
    ['a draft the shop has, compared with what is live, is ready', {}, 'ready'],
    ['a change the shop has not got is saved', changed, 'save'],
    ['a change made after an accepted save is saved too', { ...changed, standing: { kind: 'saved', at: 1, asked: true } }, 'save'],
    ['a save on its way is waited for', { ...changed, standing: { kind: 'sending' } }, 'wait'],
    ['a comparison on its way is waited for', { comparison: { status: 'reading' } }, 'wait'],
    ['a comparison that failed is asked for again by the person', { comparison: { status: 'failed' } }, 'uncompared'],
    ['a refused tree stops it', { ...changed, standing: { kind: 'refusedTree', path: 'Bags' } }, 'refused'],
    ['a refused Design stops it', { ...changed, standing: { kind: 'refusedDesign', path: 'anim' } }, 'refused'],
    ['a refused placement stops it', { ...changed, standing: { kind: 'refusedPlacement', path: 'place' } }, 'refused'],
    ['a save that failed stops it', { ...changed, standing: { kind: 'failed', failure } }, 'refused'],
    ['a draft someone else has saved stops it, changed here or not', { standing: { kind: 'stale' } }, 'refused'],
];

for (const [rule, differs, step] of steps) {
    it(rule, () => assert.equal(towardsStored({ ...stored, ...differs }), step));
}
