/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * An export asked of the export address as the admin asks: a GET naming one menu by its id, or every menu, whose
 * answer is the file under the name the server gives it, holding the menus it counts. An answer that is no export is
 * a failure, never a file to save.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRequestError } from '@hryvinskyi/admin-ui';
import { URLS } from '../../test/menus-fixtures.ts';
import { httpMenuExports, type DownloadResponse } from './menu-exports.ts';

const PAGE = 'https://admin.test/admin/hryvinskyi_mega_menu/menus/index/';
const FILE = '{"mega_menu_export":1,"shop":"shop.test","exported_at":"2026-11-16 09:30:00","menus":[{"name":"Main menu"},{"name":"Footer links"}]}';

interface Asked {
    readonly url: string;
    readonly method: string | undefined;
}

/** The export address answering `text` under `disposition`, recording what was asked of it. */
function exportsAnswering(text: string, disposition: string | null) {
    const asked: Asked[] = [];
    const exports = httpMenuExports({
        url: URLS.export,
        baseUrl: PAGE,
        fetch: async (url: string, init: RequestInit): Promise<DownloadResponse> => {
            asked.push({ url, method: init.method });
            return {
                status: 200,
                redirected: false,
                headers: { get: (name: string) => (name.toLowerCase() === 'content-disposition' ? disposition : null) },
                text: async () => text,
            };
        },
    });
    return { exports, asked };
}

const signal = (): AbortSignal => new AbortController().signal;

describe('an export', () => {
    it('of one menu asks for it by its id and answers the file under the server\'s name, with the menus it holds', async () => {
        const { exports, asked } = exportsAnswering(FILE, 'attachment; filename="main-menu-shop-test.json"');

        const file = await exports.one(7, signal());

        assert.deepEqual(file, { fileName: 'main-menu-shop-test.json', text: FILE, count: 2 });
        const target = new URL(asked[0]?.url ?? '');
        assert.deepEqual(
            [asked.length, asked[0]?.method, target.searchParams.get('id'), target.searchParams.get('all')],
            [1, 'GET', '7', null],
        );
    });

    it('of every menu asks for all of them', async () => {
        const { exports, asked } = exportsAnswering(FILE, 'attachment; filename="mega-menu-shop-test.json"');

        await exports.all(signal());

        const target = new URL(asked[0]?.url ?? '');
        assert.deepEqual([target.searchParams.get('all'), target.searchParams.get('id')], ['1', null]);
    });

    it('that answers a page in place of a file means the admin\'s session ended', async () => {
        const { exports } = exportsAnswering('<!doctype html><title>Sign in</title>', null);

        await assert.rejects(exports.one(7, signal()), (error: unknown) => isRequestError(error) && error.kind === 'expired');
    });
});
