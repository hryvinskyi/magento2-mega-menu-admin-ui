/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the preview's frames to what the render inside them says, and to what the screen tells it: the frames the
 * stage holds, the origin their own address names, and the saying handed on to the screen.
 *
 * The frames are read from the stage's box each time a message arrives or one is sent, because the windows they hold
 * are what tell a message of this preview from any other message posted to the page, and the stage swaps frames in
 * and out as drawings load. A screen that hears no messages, or that draws no frame to hear one from, listens for
 * nothing at all; what it hears it stops hearing when it goes.
 */
import type { RefObject } from 'preact';
import { useCallback, useLayoutEffect, useRef } from 'preact/hooks';
import { mode, type PreviewMode, type FromThePreview, type ToThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { PreviewMessages } from '../application/ports.ts';
import { originOf, previewSaying, tellPreview, type FramedPreview } from '../application/preview-messages.ts';

/** What the preview tells the screen, and where the screen hears it. */
export interface PreviewListening {
    /** The messages posted to this page. */
    readonly messages: PreviewMessages;
    /** Hands the screen what the preview said. */
    readonly said: (saying: FromThePreview) => void;
}

/** Tells the preview a message; nothing while the screen draws no frame. */
export type PreviewTelling = (message: ToThePreview) => void;

/** The frames in the stage's box, the newest last, under the origin their address names. */
const framedIn = (stage: RefObject<HTMLElement>, origin: string): FramedPreview => ({
    origin,
    frames: Array.from(stage.current?.querySelectorAll('iframe') ?? [], (frame) => frame.contentWindow),
});

/**
 * Listens to the render in the preview's frames, and answers how the screen tells it something.
 *
 * @param listening What is heard and who hears it; nothing when this screen hears nothing.
 * @param origin The origin the frames' own address names; null when the screen draws no frame.
 * @param stage The box the stage draws its frames in.
 */
export function usePreviewMessages(
    listening: PreviewListening | null | undefined,
    origin: string | null,
    stage: RefObject<HTMLElement>,
    behaviour: PreviewMode
): PreviewTelling {
    const current = useRef(listening);
    current.current = listening;
    const messages = listening?.messages;
    const last = useRef(behaviour);
    useLayoutEffect(() => {
        if (last.current === behaviour) return;
        last.current = behaviour;
        for (const frame of stage.current?.querySelectorAll('iframe') ?? []) {
            const target = originOf(frame.src);
            if (target) frame.contentWindow?.postMessage(mode(behaviour), target);
        }
    }, [stage, behaviour]);
    useLayoutEffect(() => {
        if (!messages || origin === null) {
            return undefined;
        }

        return messages.listen((posted) => {
            const frames = Array.from(stage.current?.querySelectorAll('iframe') ?? []);
            const sender = frames.find(frame => frame.contentWindow === posted.source);
            const expected = sender && originOf(sender.src);
            if (!expected) {
                return;
            }
            const saying = previewSaying(posted, framedIn(stage, expected));
            if (last.current === 'try' && (saying?.type === 'partClicked' || saying?.type === 'addBlockAsked')) return;
            if (saying !== null) {
                current.current?.said(saying);
            }
        });
    }, [messages, origin, stage]);

    return useCallback((message: ToThePreview): void => {
        if (origin !== null) {
            tellPreview(framedIn(stage, origin), message);
        }
    }, [origin, stage]);
}
