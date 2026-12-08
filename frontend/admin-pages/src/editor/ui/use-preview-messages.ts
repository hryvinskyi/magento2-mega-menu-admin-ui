/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the preview's frame to what the render inside it says: the frame the region drew, the origin that frame's
 * own address names, and the saying handed on to the screen.
 *
 * The frame is remembered as the region draws it, because the window it holds is what tells a message of this
 * preview from any other message posted to the page. A screen that hears no messages, or that draws no frame to
 * hear one from, listens for nothing at all; what it hears it stops hearing when it goes.
 */
import type { RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import type { PreviewMessages } from '../application/ports.ts';
import { previewSaying, type PreviewSaying } from '../application/preview-messages.ts';

/** What the preview tells the screen, and where the screen hears it. */
export interface PreviewListening {
    /** The messages posted to this page. */
    readonly messages: PreviewMessages;
    /** Hands the screen what the preview said. */
    readonly said: (saying: PreviewSaying) => void;
}

/**
 * Listens to the render in the preview's frame; answers with the reference the region gives its frame.
 *
 * @param listening What is heard and who hears it; nothing when this screen hears nothing.
 * @param origin The origin the frame's own address names; null when the screen draws no frame.
 */
export function usePreviewMessages(
    listening: PreviewListening | null | undefined,
    origin: string | null
): RefObject<HTMLIFrameElement> {
    const framed = useRef<HTMLIFrameElement | null>(null);

    useEffect(() => {
        if (listening === null || listening === undefined || origin === null) {
            return undefined;
        }

        return listening.messages.listen((posted) => {
            const saying = previewSaying(posted, { origin, window: framed.current?.contentWindow ?? null });
            if (saying !== null) {
                listening.said(saying);
            }
        });
    }, [listening, origin]);

    return framed;
}
