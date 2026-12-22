/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A picture of the media gallery as a part shows it: the file, and the size it is shown at, which keeps the width the
 * part already shows and follows the picture's own proportions in height.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { shownAt, shownPictureOf, SHOWN_WIDTH } from './shown-picture.ts';

describe('a picture chosen for a part', () => {
    it('is shown at the width the part held, as tall as its own proportions make it', () => {
        assert.deepEqual(
            shownAt('wysiwyg/weekender.jpg', { file: 'wysiwyg/old.jpg', w: 300, h: 300 }, { width: 1200, height: 1500 }),
            { file: 'wysiwyg/weekender.jpg', w: 300, h: 375 }
        );
    });

    it('is shown at the width of a block of a column when the part held no picture', () => {
        assert.deepEqual(
            shownAt('wysiwyg/weekender.jpg', null, { width: 1200, height: 1500 }),
            { file: 'wysiwyg/weekender.jpg', w: SHOWN_WIDTH, h: 350 }
        );
    });

    it('is shown at whole pixels, and never taller than the shop makes a picture', () => {
        assert.deepEqual(
            [
                shownAt('a.jpg', null, { width: 1000, height: 333 }).h,
                shownAt('a.jpg', null, { width: 100, height: 1000 }).h,
            ],
            [93, 2000]
        );
    });
});

describe('the picture a part holds', () => {
    it('is read with its file and the size it is shown at, and is nothing while any of them is missing', () => {
        assert.deepEqual(
            [shownPictureOf({ file: 'a.jpg', w: 280, h: 350 }), shownPictureOf({ file: 'a.jpg', w: 280 }), shownPictureOf(undefined)],
            [{ file: 'a.jpg', w: 280, h: 350 }, null, null]
        );
    });
});
