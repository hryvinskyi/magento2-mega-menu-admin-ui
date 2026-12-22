/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says about itself beside the screen, which store view it is drawn for, and how the frames on its
 * stage follow one another. The preview shows the last saved draft, so it is a moment behind a change not yet saved or
 * not yet drawn, and it is frozen when the saving has stopped: each of those reads differently, because each asks
 * something different of the person. A new drawing loads out of sight while the one before it stays on the stage.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DRAFT_REVISION } from '../../test/editor-document-fixtures.ts';
import { changed, drafted, saved } from '../../test/preview-fixtures.ts';
import type { EditorEvent } from './editor-state.ts';
import {
    chosenPreview,
    drawnFrom,
    firstStage,
    previewStage,
    previewStanding,
    stageSays,
    type PreviewDrawing,
    type PreviewStanding,
    type StageEvent,
    type StageFrames,
    type StorePreview,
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

/** A drawing of the preview for store view 1 from `revision` of the saved draft. */
const drawing = (revision: number): PreviewDrawing => ({
    key: `1:${String(revision)}`,
    address: `https://shop.test/en/mega_menu/preview/index/?store=1&r=${String(revision)}`,
    revision,
});

const FIRST = drawing(4);
const SECOND = drawing(5);
const THIRD = drawing(6);

/** The stage after `events`, starting from the first drawing loading. */
const staged = (...events: readonly StageEvent[]): StageFrames =>
    events.reduce<StageFrames>((stage, event) => previewStage(stage, event), firstStage(FIRST));

/** The stage once the first drawing has loaded and is on the screen. */
const SHOWING: readonly StageEvent[] = [{ type: 'loaded', key: FIRST.key, finding: 'drawn' }];

describe('the frames on the preview’s stage', () => {
    it('loads the first drawing with nothing on the stage yet, saying it is on its way', () => {
        const stage = staged();

        assert.equal(stage.shown, null);
        assert.equal(stage.next?.key, FIRST.key);
        assert.deepEqual(stageSays(stage), { verdict: 'loading', updating: true, missed: false });
    });

    it('shows a drawing once its page has loaded', () => {
        const stage = staged(...SHOWING);

        assert.equal(stage.shown?.drawing.key, FIRST.key);
        assert.equal(stage.next, null);
        assert.deepEqual(stageSays(stage), { verdict: 'drawn', updating: false, missed: false });
    });

    it('keeps the drawing on the stage while the next one loads out of sight, and says it is updating', () => {
        const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND });

        assert.equal(stage.shown?.drawing.key, FIRST.key, 'the page already drawn stays on the stage');
        assert.equal(stage.next?.key, SECOND.key);
        assert.deepEqual(stageSays(stage), { verdict: 'drawn', updating: true, missed: false });
    });

    it('swaps the next drawing in once its page has loaded, and lets the one before it fade out', () => {
        const swapped = staged(...SHOWING, { type: 'draw', drawing: SECOND }, { type: 'loaded', key: SECOND.key, finding: 'drawn' });

        assert.equal(swapped.shown?.drawing.key, SECOND.key);
        assert.equal(swapped.leaving?.key, FIRST.key, 'the page before it is still under it while it fades in');
        assert.equal(swapped.next, null);
        assert.equal(previewStage(swapped, { type: 'faded', key: FIRST.key }).leaving, null);
    });

    it('swaps in a page that turned out to show no mega menu, and says so', () => {
        const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND }, { type: 'loaded', key: SECOND.key, finding: 'switchedOff' });

        assert.equal(stage.shown?.drawing.key, SECOND.key);
        assert.equal(stageSays(stage).verdict, 'switchedOff');
    });

    const misses: readonly (readonly [string, StageEvent<'loaded' | 'late'>])[] = [
        ['refused to be framed', { type: 'loaded', key: SECOND.key, finding: 'unreadable' }],
        ['did not arrive in time', { type: 'late', key: SECOND.key }],
    ];

    for (const [what, missed] of misses) {
        it(`leaves the drawing on the stage, and says it was not updated, when the next one ${what}`, () => {
            const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND }, missed);

            assert.equal(stage.shown?.drawing.key, FIRST.key);
            assert.equal(stage.next, null);
            assert.deepEqual(stageSays(stage), { verdict: 'drawn', updating: false, missed: true });
        });

        it(`says the preview is not shown here when the first drawing ${what}`, () => {
            const stage = staged({ ...missed, key: FIRST.key });

            assert.deepEqual(stageSays(stage), { verdict: 'refused', updating: false, missed: false });
        });
    }

    it('forgets a drawing that was not updated as soon as another is asked for', () => {
        const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND }, { type: 'late', key: SECOND.key }, { type: 'draw', drawing: THIRD });

        assert.deepEqual(stageSays(stage), { verdict: 'drawn', updating: true, missed: false });
    });

    it('drops a drawing still loading when a newer one is asked for, and never swaps it in', () => {
        const stage = staged(
            ...SHOWING,
            { type: 'draw', drawing: SECOND },
            { type: 'draw', drawing: THIRD },
            { type: 'loaded', key: SECOND.key, finding: 'drawn' },
            { type: 'late', key: SECOND.key },
        );

        assert.equal(stage.shown?.drawing.key, FIRST.key, 'the dropped drawing’s page never reaches the stage');
        assert.equal(stage.next?.key, THIRD.key, 'and its deadline does not end the newer one');
        assert.equal(stageSays(stage).missed, false);
    });

    it('drops the drawing loading when the one on the stage is asked for again', () => {
        const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND }, { type: 'draw', drawing: FIRST });

        assert.equal(stage.shown?.drawing.key, FIRST.key);
        assert.equal(stage.next, null);
    });

    it('reads again what the drawing on the stage shows when its page loads again', () => {
        const stage = staged(...SHOWING, { type: 'loaded', key: FIRST.key, finding: 'switchedOff' });

        assert.equal(stageSays(stage).verdict, 'switchedOff');
    });

    it('asks for a drawing once, however often it is asked for, even after it did not come', () => {
        const missed = staged(...SHOWING, { type: 'draw', drawing: SECOND }, { type: 'late', key: SECOND.key });

        assert.ok(previewStage(missed, { type: 'draw', drawing: SECOND }) === missed);
        assert.equal(staged({ type: 'late', key: FIRST.key }, { type: 'draw', drawing: FIRST }).next, null);
    });

    it('is drawn from the revision of the drawing on the stage, not of the one loading', () => {
        const stage = staged(...SHOWING, { type: 'draw', drawing: SECOND });

        assert.equal(drawnFrom(stage, 9), FIRST.revision);
        assert.equal(drawnFrom(previewStage(stage, { type: 'loaded', key: SECOND.key, finding: 'drawn' }), 9), SECOND.revision);
        assert.equal(
            drawnFrom(staged({ type: 'draw', drawing: SECOND }), 9),
            FIRST.revision,
            'before anything is shown, from the first drawing asked for, not a newer one on its way',
        );
        assert.equal(drawnFrom(firstStage(null), 9), 9, 'and from the screen’s own when nothing was ever asked for');
    });
});
