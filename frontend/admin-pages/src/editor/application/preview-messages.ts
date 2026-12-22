/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says to the screen, read from a message posted to this page, and where the screen posts what it
 * tells the preview.
 *
 * The preview is the storefront's own render in a frame: a document of its own, which cannot be called and cannot
 * call. So it posts messages, and nothing in one is believed until all three facts hold — it came from the origin
 * the frames' own signed address names, from the window of a frame the stage holds, and in a shape the preview
 * protocol reads. Anything else was posted by another page, by another frame of this page, or by something that is
 * not the render at all, and this screen holds a draft nobody has published: it changes nothing.
 *
 * While a next drawing loads over the one shown, the stage holds more than one frame. What a person does in the frame
 * shown — a part picked, a block asked for — counts from any frame the stage holds, so a pick is not lost to a
 * drawing still on its way; what a frame says about its own drawing counts only from the newest frame, so the frame
 * on its way out cannot overwrite what the next one says.
 *
 * What the screen tells the preview goes to the newest frame, and only to the origin of the preview's own address:
 * the browser delivers it to no page of any other origin that frame may be showing.
 */
import {
    readFromThePreview,
    type FromThePreview,
    type FromThePreviewType,
    type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { FrameWindow, PostedMessage } from './ports.ts';

/** The frames of the preview: the origin their own address names, and their windows in the order they were asked for. */
export interface FramedPreview {
    readonly origin: string;
    /** The window of each frame on the stage, the newest last; null for a frame that holds none. */
    readonly frames: readonly (FrameWindow | null)[];
}

/** Whether a frame that is not the newest is believed when it says this: only for what a person does in it. */
const fromAnyFrame: { readonly [K in FromThePreviewType]: boolean } = Object.freeze({
    ready: false,
    partClicked: true,
    submenuShown: false,
    partsHidden: false,
    addBlockAsked: true,
    drawn: false,
    barItemPicked: true,
});

/**
 * The origin an address names; null when it is no address at all, from which nothing is ever believed.
 *
 * @param address The signed address of a preview, as the page's document carries it
 */
export function originOf(address: string): string | null {
    try {
        return new URL(address).origin;
    } catch {
        return null;
    }
}

/** What the preview said; null when the message is not the preview's, or not one the frame it came from may say. */
export function previewSaying(posted: PostedMessage, framed: FramedPreview): FromThePreview | null {
    const from = framed.frames.findIndex((frame) => frame !== null && frame === posted.source);
    if (posted.origin !== framed.origin || from === -1) {
        return null;
    }
    const message = readFromThePreview(posted.data);
    if (message === null) {
        return null;
    }

    return from === framed.frames.length - 1 || fromAnyFrame[message.type] ? message : null;
}

/** Tells the newest frame of the preview `message`, at the origin of the preview's own address; no frame, no message. */
export function tellPreview(framed: FramedPreview, message: ToThePreview): void {
    framed.frames.at(-1)?.postMessage(message, framed.origin);
}
