/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the preview says to the screen, read from a message posted to this page.
 *
 * The preview is the storefront's own render in a frame: a document of its own, which cannot be called and cannot
 * call. So it posts messages, and nothing in one is believed until all three facts hold — it came from the origin
 * the frame's own signed address names, from the window of that very frame, and in the shape that render posts.
 * Anything else was posted by another page, by another frame of this page, or by something that is not the render
 * at all, and this screen holds a draft nobody has published: it changes nothing.
 *
 * The message is unread text until this reader has it: the saying it answers with is the screen's own vocabulary,
 * and what the render sends is never handed on as it arrived.
 */
import type { PostedMessage } from './ports.ts';

/** The mark the render of a draft puts on everything it posts. */
const FROM_THE_PREVIEW = 'hryvinskyi:mega-menu-preview';

interface PreviewSayings {
    /** A person clicked this part of the menu in the preview. */
    partClicked: { readonly partId: string };
    /** The preview is showing the submenu of this part; null when it shows none. */
    submenuShown: { readonly partId: string | null };
}

export type PreviewSayingKind = keyof PreviewSayings;

export type PreviewSaying<K extends PreviewSayingKind = PreviewSayingKind> =
    { [P in K]: { readonly kind: P } & PreviewSayings[P] }[K];

/** The frame the editor drew: the origin its own address names, and the window it holds. */
export interface FramedPreview {
    readonly origin: string;
    /** The frame's window; nothing while the frame holds none, when no message can be of it. */
    readonly window: unknown;
}

/** What each name a render sends comes to; a name it sends with no part named says nothing. */
const sayings: {
    readonly [K in PreviewSayingKind]: (part: string | null) => PreviewSaying | null;
} = Object.freeze({
    partClicked: (part: string | null): PreviewSaying | null =>
        (part === null ? null : { kind: 'partClicked', partId: part }),
    submenuShown: (part: string | null): PreviewSaying => ({ kind: 'submenuShown', partId: part }),
});

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const isSaying = (value: unknown): value is PreviewSayingKind =>
    typeof value === 'string' && Object.hasOwn(sayings, value);

/** The part a message names; null when it names none. */
const partOf = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** What a message says, read from what was posted; null for anything the render does not send. */
function sayingOf(data: unknown): PreviewSaying | null {
    if (!isRecord(data) || data['mega'] !== FROM_THE_PREVIEW || !isSaying(data['says'])) {
        return null;
    }

    return sayings[data['says']](partOf(data['part']));
}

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

/** What the preview said; null when the message is not the preview's, or says nothing the screen knows. */
export function previewSaying(posted: PostedMessage, frame: FramedPreview): PreviewSaying | null {
    if (frame.window === null || frame.window === undefined) {
        return null;
    }
    if (posted.origin !== frame.origin || posted.source !== frame.window) {
        return null;
    }

    return sayingOf(posted.data);
}
