/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Reads the bars of the menus' saved drafts from their address: `{"menus": [{"id", "bars", "warnings"}], "fonts"}`,
 * each bar as the server describes one for a browser to measure. The server writes every draft whole to describe it, so
 * the reading has a longer deadline than the list's.
 */
import { at, items, record, wholeNumber, type JsonClient } from '@hryvinskyi/admin-ui';
import { barFont, measurableBar } from '../../shared/adapters/measurable-bar.ts';
import type { DraftBars, MenuBars } from '../application/ports.ts';

const DEADLINE_MS = 60_000;

function draftBars(value: unknown, path: string): DraftBars {
    const fields = record(value, path);
    return {
        id: wholeNumber(fields['id'], at(path, 'id')),
        bars: items(fields['bars'], at(path, 'bars'), measurableBar),
        warnings: wholeNumber(fields['warnings'], at(path, 'warnings')),
    };
}

export const pageMenuBars = (client: JsonClient, url: string): MenuBars => Object.freeze({
    async read(signal: AbortSignal) {
        const answer = record(await client.get(url, { signal, timeoutMs: DEADLINE_MS }), '$');
        return { menus: items(answer['menus'], '$.menus', draftBars), fonts: items(answer['fonts'], '$.fonts', barFont) };
    },
});
