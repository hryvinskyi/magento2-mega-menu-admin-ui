/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
/** How much more of the menus' saved drafts needs a look once each is written whole and its bars are measured. */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { URLS } from '../../test/menus-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { pageMenuBars } from '../adapters/menu-bars.ts';
import { laterFindings } from './later-findings.ts';

const LETTER = 10;

const bar = (title: string, room: number, font = 'Sans'): Record<string, unknown> => ({
    view: 1, campaign: null, font, viewport: 1024, room, gap: 30,
    entries: [{ id: 'i', key: 'i', title, was: title, caps: false, size: 14, weight: 600, spacing: 0, suffix: '', extra: 0, badge: null }],
});

it('adds one for a menu with a bar wider than its room, an estimate when only fonts that did not load say so', async () => {
    const script = scriptedClient();
    const found = laterFindings(
        pageMenuBars(script.client, URLS.bars),
        async () => ({ width: (text) => text.length * LETTER, missing: new Set(['Lost']) }),
        new AbortController().signal,
    );
    script.answer({
        menus: [
            { id: 1, bars: [bar('Bags', 40), bar('Accessories', 109, 'Lost'), bar('Accessories', 109)], warnings: 0 },
            { id: 2, bars: [bar('Accessories', 109, 'Lost'), bar('Bags', 40)], warnings: 2 },
            { id: 3, bars: [bar('About', 50, 'Lost')], warnings: 1 },
            { id: 4, bars: [bar('About', 50)], warnings: 0 },
        ],
        fonts: [{ fontFamily: 'Sans', fontUrl: null, weight: 600 }, { fontFamily: 'Lost', fontUrl: '/lost.woff2', weight: 600 }],
    });

    assert.deepEqual([...await found], [
        [1, { count: 1, estimated: false }], [2, { count: 3, estimated: true }], [3, { count: 1, estimated: false }],
    ]);
    assert.deepEqual(script.requests.map(({ method, url }) => [method, url]), [['get', URLS.bars]]);
});
