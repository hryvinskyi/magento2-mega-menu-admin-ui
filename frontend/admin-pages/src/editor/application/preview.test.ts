/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says about itself beside the screen, and which store view it is drawn for. The preview shows the last
 * saved draft, so it is a moment behind a change not yet saved or not yet drawn, and it is frozen when the saving has
 * stopped: each of those reads differently, because each asks something different of the person.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StageFrames } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { DRAFT_REVISION } from '../../test/editor-document-fixtures.ts';
import { changed, drafted, saved } from '../../test/preview-fixtures.ts';
import type { EditorEvent } from './editor-state.ts';
import {
    chosenPreview, drawnFrom, previewStanding, type PreviewStanding, type StorePreview,
} from './preview.ts';

describe('how the preview stands beside the screen', () => {
    it('says nothing while it shows the draft as saved', () => {
        assert.deepEqual(previewStanding(drafted(), DRAFT_REVISION), { kind: 'current' });
    });

    it('is a moment behind once the draft is saved and until the preview has been drawn from that save', () => {
        const draft = drafted(changed(3), { type: 'saveStarted' }, saved(DRAFT_REVISION + 1, 3));

        assert.deepEqual(previewStanding(draft, DRAFT_REVISION), { kind: 'behind' });
        assert.deepEqual(previewStanding(draft, DRAFT_REVISION + 1), { kind: 'current' });
    });

    const whileUnsaved: readonly (readonly [string, readonly EditorEvent[], PreviewStanding])[] = [
        ['not yet sent', [changed(3)], { kind: 'behind' }],
        ['on its way', [changed(3), { type: 'saveStarted' }], { kind: 'behind' }],
        ['changed again after a save landed', [changed(3), saved(DRAFT_REVISION + 1, 3), changed(4)], { kind: 'behind' }],
        ['refused for a tree the engine will not read', [changed(3), { type: 'saveRefusedTree', path: 'kids[0]' }], { kind: 'frozenByTree', path: 'kids[0]' }],
        ['refused because someone else saved', [changed(3), { type: 'saveStale' }], { kind: 'frozenBySomeoneElse' }],
        [
            'failed as a request',
            [changed(3), { type: 'saveFailed', failure: { kind: 'network', reason: null } }],
            { kind: 'frozenByFailure' },
        ],
    ];

    for (const [what, events, standing] of whileUnsaved) {
        it(`reads as ${standing.kind} for a change ${what}`, () => {
            const revision = events.some((event) => event.type === 'saved') ? DRAFT_REVISION + 1 : DRAFT_REVISION;

            assert.deepEqual(previewStanding(drafted(...events), revision), standing);
        });
    }

    it('is frozen when someone else saved, even though the screen holds nothing the saved draft lacks', () => {
        assert.deepEqual(previewStanding(drafted({ type: 'saveStale' }), DRAFT_REVISION), { kind: 'frozenBySomeoneElse' });
    });
});

describe('which store view the preview is drawn for', () => {
    const previews: readonly StorePreview[] = [
        { storeId: 2, address: 'https://shop.test/de/mega_menu/preview/index/?store=2' },
        { storeId: 1, address: 'https://shop.test/en/mega_menu/preview/index/?store=1' },
    ];

    it('is the one the admin picked, when the menu has a preview for it', () => {
        assert.equal(chosenPreview(previews, 1)?.address, previews[1]?.address);
    });

    it('is the first the menu has one for, when nothing is picked or the pick has none', () => {
        assert.equal(chosenPreview(previews, null)?.storeId, 2);
        assert.equal(chosenPreview(previews, 9)?.storeId, 2);
    });

    it('is none when the shop has no preview at all', () => {
        assert.equal(chosenPreview([], 1), null);
    });
});

describe('the saved draft the preview shows', () => {
    const stage: StageFrames = { shown: null, next: null, leaving: null, missed: false, asked: null, from: 4 };

    it('is the one its stage is drawn from, whatever the screen holds', () => {
        assert.equal(drawnFrom(stage, 9), 4);
    });

    it('is the screen’s own when nothing was ever asked for', () => {
        assert.equal(drawnFrom({ ...stage, from: null }, 9), 9);
    });
});
