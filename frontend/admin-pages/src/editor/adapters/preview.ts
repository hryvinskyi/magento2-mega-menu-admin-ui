/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor reads out of a preview frame that has finished loading.
 *
 * The browser hands this page the frame's document only when the frame shows a page of this page's own origin; a
 * storefront that refused to be framed, or one on another origin, gives it none. A store view that shows no mega menu
 * answers with a sentence of its own, marked `data-mm-preview="off"`, which is how the editor tells it from a page.
 */
import type { FrameFinding, FramedPage, PreviewFrames } from '../application/ports.ts';

/** The mark the storefront's render puts on its sentence that the mega menu is switched off. */
const SWITCHED_OFF = '[data-mm-preview="off"]';

export const framedPages: PreviewFrames = Object.freeze({
    read(frame: FramedPage): FrameFinding {
        if (frame.contentDocument === null) {
            return 'unreadable';
        }

        return frame.contentDocument.querySelector(SWITCHED_OFF) === null ? 'drawn' : 'switchedOff';
    },
});
