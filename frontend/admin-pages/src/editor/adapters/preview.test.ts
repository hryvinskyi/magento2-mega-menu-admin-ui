/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor reads out of a preview frame that has finished loading: the storefront's own answer when a store
 * view shows no mega menu, the page as a visitor would see it, or nothing at all when the browser keeps the frame's
 * document from this page.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { framedPages } from './preview.ts';

const page = (html: string): Document => new DOMParser().parseFromString(html, 'text/html');

describe('what a loaded preview frame shows', () => {
    it('is the storefront’s own sentence when the store view shows no mega menu', () => {
        const off = '<p class="mm-preview__nothing" data-mm-preview="off">The mega menu is switched off in this store view.</p>';

        assert.equal(framedPages.read({ contentDocument: page(`<body>${off}</body>`) }), 'switchedOff');
    });

    it('is a drawn page when the answer carries no such sentence', () => {
        const menu = '<nav class="mm-menu"><a href="/bags">Bags</a></nav>';

        assert.equal(framedPages.read({ contentDocument: page(`<body>${menu}</body>`) }), 'drawn');
    });

    it('is unreadable when the browser gives this page no document of the frame', () => {
        assert.equal(framedPages.read({ contentDocument: null }), 'unreadable');
    });
});
