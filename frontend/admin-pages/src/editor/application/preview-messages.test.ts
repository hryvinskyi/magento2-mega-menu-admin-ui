/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor believes of a message posted to its page: only the render of the draft in its own frame says
 * anything to it, and only in the shape that render posts.
 *
 * The screen holds a draft nobody has published, so a message is read for three facts before any of it is believed —
 * the origin the frame's own signed address names, the window of that very frame, and the shape. A message from any
 * other page, from any other frame of this page, or in any other shape changes nothing at all.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PostedMessage } from './ports.ts';
import { previewSaying, type PreviewSaying } from './preview-messages.ts';

/** The origin the frame's address names: the storefront's. */
const SHOP = 'https://shop.test';

/** The window of the frame the editor drew, and one of some other frame of the same page. */
const FRAME = { name: 'the frame of the preview' };
const ANOTHER = { name: 'another frame of the page' };

const CLICKED = { mega: 'hryvinskyi:mega-menu-preview', says: 'partClicked', part: 'i_bags' };
const SHOWN = { mega: 'hryvinskyi:mega-menu-preview', says: 'submenuShown', part: 'i_sale' };

const posted = (data: unknown, origin: string = SHOP, source: unknown = FRAME): PostedMessage =>
    ({ origin, source, data });

/** What the editor reads from each message, and what the frame it drew is: its address's origin and its window. */
const readings: readonly (readonly [string, PostedMessage, unknown, PreviewSaying | null])[] = [
    [
        'a part of the menu clicked in the render',
        posted(CLICKED),
        FRAME,
        { kind: 'partClicked', partId: 'i_bags' },
    ],
    [
        'the part whose submenu the render shows',
        posted(SHOWN),
        FRAME,
        { kind: 'submenuShown', partId: 'i_sale' },
    ],
    [
        'the render showing no submenu at all',
        posted({ ...SHOWN, part: null }),
        FRAME,
        { kind: 'submenuShown', partId: null },
    ],
    ['a message from another origin', posted(CLICKED, 'https://elsewhere.test'), FRAME, null],
    ['a message from another frame of this page', posted(CLICKED, SHOP, ANOTHER), FRAME, null],
    ['a message of a page with no frame of its own', posted(CLICKED, SHOP, null), null, null],
    ['a message without the render’s own mark', posted({ says: 'partClicked', part: 'i_bags' }), FRAME, null],
    ['a message saying something the render never says', posted({ ...CLICKED, says: 'treeChanged' }), FRAME, null],
    ['a part clicked without a part named', posted({ ...CLICKED, part: '' }), FRAME, null],
];

describe('a message posted to the editor’s page', () => {
    for (const [what, message, framed, saying] of readings) {
        it(`${saying === null ? 'changes nothing: ' : 'is read as '}${what}`, () => {
            assert.deepEqual(previewSaying(message, { origin: SHOP, window: framed }), saying);
        });
    }
});
