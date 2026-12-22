/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The draft on the screen beside its tree: the Design and the placement a person edits, which tab of the menu's
 * column they work in, and what the last accepted save said about the headers a publish would take.
 *
 * Whether the screen is ahead of the saved draft is read from all three things a save carries, by value, so a choice
 * changed and changed back again asks for no save. Picking a part keeps the Design tab, where the part's own design
 * shows, and leaves Placement for Items, where its settings are.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { storedBar } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { readOf, savedOf, startingDesign, startingPlacement } from '../../test/draft-fixtures.ts';
import { withChoice } from '../domain/menu-design.ts';
import { withPlace } from '../domain/placement.ts';
import {
    autosaveStopped,
    draftOf,
    editorReducer,
    openEditor,
    unsaved,
    type DraftOnScreen,
    type EditorEvent,
    type EditorState,
    type EditorTab,
} from './editor-state.ts';

/** The draft on the screen after `events`, starting from the one that was read. */
function drafted(...events: readonly EditorEvent[]): DraftOnScreen {
    const all: readonly EditorEvent[] = [readOf(treeOf(storedBar())), ...events];
    const draft = draftOf(all.reduce<EditorState>((state, event) => editorReducer(state, event), openEditor()));
    assert.ok(draft !== null, 'a draft is on the screen');

    return draft;
}

const leftAligned = (): EditorEvent => ({ type: 'designChanged', design: withChoice(startingDesign(), 'align', 'left') });

const byHand = (): EditorEvent => ({ type: 'placementChanged', placement: withPlace(startingPlacement(), 'manual') });

const shown = (tab: EditorTab): EditorEvent => ({ type: 'tabShown', tab });

describe('the draft as it is read', () => {
    it('holds the Design and the placement it was read with, is on Items, and knows of no save’s headers yet', () => {
        const draft = drafted();

        assert.deepEqual(draft.design, startingDesign());
        assert.deepEqual(draft.placement, startingPlacement());
        assert.equal(draft.tab, 'items');
        assert.equal(draft.headers, null);
    });
});

describe('a change of the Design or the placement', () => {
    const changes: readonly (readonly [string, () => EditorEvent])[] = [
        ['the Design', leftAligned],
        ['the placement', byHand],
    ];

    for (const [what, change] of changes) {
        it(`to ${what} leaves the screen ahead of the saved draft`, () => {
            assert.equal(unsaved(drafted(change())), true);
        });
    }

    it('is saved by a save that carried it', () => {
        const design = withChoice(startingDesign(), 'align', 'left');
        const placement = withPlace(startingPlacement(), 'manual');

        const draft = drafted(leftAligned(), byHand(), savedOf(5, 0, 1, { design, placement }));

        assert.equal(unsaved(draft), false);
    });

    it('made while a save was on its way stays unsaved after that save lands', () => {
        const draft = drafted(leftAligned(), byHand(), savedOf(5, 0, 1, { design: withChoice(startingDesign(), 'align', 'left') }));

        assert.equal(unsaved(draft), true, 'the save carried the Design, not the placement changed meanwhile');
    });

    it('changed back to what is saved leaves nothing to save', () => {
        const draft = drafted(leftAligned(), { type: 'designChanged', design: startingDesign() });

        assert.equal(unsaved(draft), false);
    });
});

describe('what an accepted save says about the headers', () => {
    it('is what the screen holds until the next save answers', () => {
        const headers = [{ storeId: 2, heldBy: { id: 9, name: 'Trade menu' } }];

        assert.deepEqual(drafted(savedOf(5, 0, 1, { headers })).headers, headers);
    });
});

describe('a save refused for the Design or the placement', () => {
    const refusals: readonly (readonly [EditorEvent, string, string])[] = [
        [{ type: 'saveRefusedDesign', path: 'design.hl' }, 'refusedDesign', 'design.hl'],
        [{ type: 'saveRefusedPlacement', path: 'placement.place' }, 'refusedPlacement', 'placement.place'],
    ];

    for (const [refusal, kind, path] of refusals) {
        it(`stands as ${kind} with the place of the fault, and the next change saves again`, () => {
            const draft = drafted(leftAligned(), { type: 'saveStarted' }, refusal);

            assert.deepEqual(draft.standing, { kind, path });
            assert.equal(autosaveStopped(draft), false);
            assert.equal(unsaved(draft), true);
        });
    }
});

describe('picking a part', () => {
    const picks: readonly (readonly [EditorTab, EditorTab])[] = [
        ['items', 'items'],
        ['design', 'design'],
        ['place', 'items'],
    ];

    for (const [from, to] of picks) {
        it(`on ${from} leaves the column on ${to}`, () => {
            const draft = drafted(shown(from), { type: 'selected', partId: 'i_sale' });

            assert.equal(draft.tab, to);
            assert.equal(draft.selected, 'i_sale');
        });
    }

    it('keeps the part when the person moves to another tab', () => {
        const draft = drafted({ type: 'selected', partId: 'i_sale' }, shown('design'));

        assert.equal(draft.selected, 'i_sale');
    });

    it('back to nothing on Design stays on Design, where the menu’s own Design shows', () => {
        const draft = drafted(shown('design'), { type: 'selected', partId: 'i_sale' }, { type: 'selected', partId: null });

        assert.equal(draft.tab, 'design');
        assert.equal(draft.selected, null);
    });
});
