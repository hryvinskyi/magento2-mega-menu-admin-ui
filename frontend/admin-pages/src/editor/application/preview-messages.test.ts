/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor believes of a message posted to its page, and where it posts its own: only the render of the draft
 * in a frame of its own preview says anything to it, and it tells that render nothing anyone else could hear.
 *
 * The screen holds a draft nobody has published, so a message is read for three facts before any of it is believed —
 * the origin the frames' own signed address names, the window of a frame the stage holds, and the shape the protocol
 * reads. While a next drawing loads over the one shown, the stage holds two frames: a part a person picks in the one
 * shown still counts, but what a frame says about its own drawing counts only from the newest frame, so the frame on
 * its way out cannot overwrite what the next one says.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    addBlockAsked,
    drawn,
    open,
    partClicked,
    partsHidden,
    ready,
    submenuShown,
    type FromThePreview,
    type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { FrameWindow, PostedMessage } from './ports.ts';
import { previewSaying, tellPreview, type FramedPreview } from './preview-messages.ts';

/** The origin the frames' address names: the storefront's. */
const SHOP = 'https://shop.test';

/** A frame's window, which records what the editor posts to it. */
interface RecordingFrame extends FrameWindow {
    readonly told: { readonly message: unknown; readonly origin: string }[];
}

const frame = (): RecordingFrame => {
    const told: { message: unknown; origin: string }[] = [];

    return { told, postMessage: (message, origin) => void told.push({ message, origin }) };
};

/** The frame on the stage, and the next one loading over it. */
const SHOWN = frame();
const NEXT = frame();
const ELSEWHERE = frame();

const stage: FramedPreview = { origin: SHOP, frames: [SHOWN, NEXT] };

const posted = (data: unknown, source: unknown = NEXT, origin: string = SHOP): PostedMessage =>
    ({ origin, source, data });

/** What the editor reads from each message posted to its page. */
const readings: readonly (readonly [string, PostedMessage, FramedPreview, FromThePreview | null])[] = [
    ['what the newest frame says', posted(submenuShown('i_sale')), stage, submenuShown('i_sale')],
    ['a part picked in the frame shown while the next one loads', posted(partClicked('i_bags'), SHOWN), stage, partClicked('i_bags')],
    ['a block asked for in the frame shown while the next one loads', posted(addBlockAsked('c_left'), SHOWN), stage, addBlockAsked('c_left')],
    ['the parts the frame shown left out, while the next one loads', posted(partsHidden(['i_sale']), SHOWN), stage, null],
    ['the submenu the frame shown shows, while the next one loads', posted(submenuShown('i_sale'), SHOWN), stage, null],
    ['the frame shown saying it is ready, while the next one loads', posted(ready(), SHOWN), stage, null],
    ['the frame shown saying what it drew, while the next one loads', posted(drawn('t0k', 'shown'), SHOWN), stage, null],
    ['a message from another origin', posted(ready(), NEXT, 'https://elsewhere.test'), stage, null],
    ['a message from a window the stage does not hold', posted(partClicked('i_bags'), ELSEWHERE), stage, null],
    ['a message from no window, while the stage holds a frame with none', posted(ready(), null), { origin: SHOP, frames: [null] }, null],
    ['a message the protocol cannot read', posted({ ...partClicked('i_bags'), partId: '' }), stage, null],
];

describe('a message posted to the editor’s page', () => {
    for (const [what, message, framed, saying] of readings) {
        it(`${saying === null ? 'changes nothing: ' : 'is read as '}${what}`, () => {
            assert.deepEqual(previewSaying(message, framed), saying);
        });
    }
});

describe('a message the editor tells its preview', () => {
    it('goes to the newest frame on the stage, at the origin of the preview’s own address and no other', () => {
        const shown = frame();
        const next = frame();
        const message: ToThePreview = open('i_bags');

        tellPreview({ origin: SHOP, frames: [shown, next] }, message);

        assert.deepEqual(next.told, [{ message, origin: SHOP }]);
        assert.deepEqual(shown.told, []);
    });
});
