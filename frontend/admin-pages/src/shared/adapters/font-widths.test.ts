/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it, mock } from 'node:test';
import { fontRuler } from './font-widths.ts';

const signal = new AbortController().signal;
const font = (fontFamily: string, fontUrl: string | null) => ({ fontFamily, fontUrl, weight: 600 });

/** A browser that draws text ten pixels a letter and gets the font files it is told of. */
function browser(files: readonly string[]) {
    mock.method(HTMLCanvasElement.prototype, 'getContext',
        () => ({ font: '', measureText: (text: string) => ({ width: text.length * 10 }) }));
    mock.method(globalThis, 'fetch', async (url: string) => new Response('', { status: files.includes(url) ? 200 : 404 }));
    Object.defineProperty(globalThis, 'FontFace', { configurable: true, value: class { load = async () => this; } });
    Object.defineProperty(document, 'fonts', { configurable: true, value: { add: () => undefined } });
}

afterEach(() => mock.restoreAll());

it('names the font whose file did not come, and neither one that came nor one that needs no file', async () => {
    browser(['/luma.woff2']);
    const ruler = await fontRuler([font('Luma', '/luma.woff2'), font('Hyva', '/hyva.woff2'), font('sans-serif', null)], signal);
    assert.deepEqual([...ruler.missing], ['Hyva']);
    assert.equal(ruler.width('Bags', 14, 600, 'Hyva'), 40);
});
