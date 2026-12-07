/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The built Menus page, run as the page runs it (see `built-page.ts`): its output started on the printed island root
 * with a document carrying every phrase of the page's contract and a shop with no menu, the built kit drawing the
 * module's tabs, and the page reading the menus it was printed with and saying, in its own words, that there is none
 * yet.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { it, mock } from 'node:test';
import { waitFor } from '@testing-library/preact';
import { menusDocument, noMenuData } from '../src/test/menus-fixtures.ts';
import { builtPage } from './built-page.ts';

const ISLAND = 'mega-menu-menus';
const OUTPUT = 'menus.js';
const PHRASES = new URL('../../../Test/_contract/admin-pages/menus-phrases.json', import.meta.url);

/** The page's phrase keys, as its contract lists them. */
function contractKeys(): readonly string[] {
    const value: unknown = JSON.parse(readFileSync(PHRASES, 'utf8'));
    const keys: unknown = typeof value === 'object' && value !== null ? Reflect.get(value, 'keys') : undefined;
    if (!Array.isArray(keys) || !keys.every((key: unknown): key is string => typeof key === 'string')) {
        throw new Error('menus-phrases.json: expected {"keys": [string, …]}');
    }
    return keys;
}

/** The page's part of the document as the server prints it for a shop with no menu, each phrase worded as its own key. */
const pageDocument = (): Record<string, unknown> =>
    menusDocument(noMenuData(), Object.fromEntries(contractKeys().map((key) => [key, key])));

const page = builtPage({ island: ISLAND, output: OUTPUT });

it('the built entry starts the Menus page on the printed root, under the kit\'s tabs, with the menus it was printed with', async () => {
    const errors = mock.method(console, 'error', () => undefined);
    const root = page.place(pageDocument());

    await import(page.entry());

    await waitFor(() => assert.ok(root.querySelector('nav.hui-modnav a[aria-current="page"]')));
    assert.equal(root.querySelector(`[data-role="${ISLAND}-loading"]`), null, 'the printed loading line is gone');
    assert.equal(root.querySelector('nav.hui-modnav a[aria-current="page"]')?.textContent, 'Menus');
    assert.equal(root.querySelector('.hui-cardstate__title')?.textContent, 'menus.empty.title', 'no menu yet, in the page\'s own words');
    assert.deepEqual(errors.mock.calls.map((call) => call.arguments.map(String).join(' ')), []);
    errors.mock.restore();
});
