/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the screen asks of the `previewAddress` endpoint and what it makes of the answer, through the page's own JSON
 * client over a server a test answers for: the visit's facts sent as the server reads them, and the answer read
 * before the screen is given any of it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPageClient, isContractError, type Fetch, type HttpResponse } from '@hryvinskyi/admin-ui';
import { editorUrl } from '../../test/editor-document-fixtures.ts';
import { pageViewAsClient } from './view-as-client.ts';

interface Call {
    readonly url: string;
    readonly body: string;
}

/** A server that answers every request with one body, recording what it was asked. */
function server(body: unknown): { readonly client: ReturnType<typeof pageViewAsClient>; readonly calls: Call[] } {
    const calls: Call[] = [];
    const fetch: Fetch = (url, init): Promise<HttpResponse> => {
        calls.push({ url, body: typeof init.body === 'string' ? init.body : '' });

        return Promise.resolve({ status: 200, redirected: false, text: (): Promise<string> => Promise.resolve(JSON.stringify(body)) });
    };
    const page = createPageClient({ formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/', fetch });

    return { client: pageViewAsClient(page, editorUrl), calls };
}

const signal = (): AbortSignal => new AbortController().signal;

describe('the address of a visit', () => {
    it('is asked at the menu’s own address with the store view, group, day and page, and read as the signed address', async () => {
        const { client, calls } = server({ address: 'https://shop.test/preview?sig=a' });

        const address = await client.addressOf({ storeId: 1, groupId: 2, day: '2026-12-10', page: 'cat:9' }, signal());

        assert.equal(address, 'https://shop.test/preview?sig=a');
        assert.ok(calls[0]?.url.startsWith(editorUrl('previewAddress')), 'the menu’s own address, with the page’s form key added');
        assert.deepEqual(JSON.parse(calls[0]?.body ?? ''), { storeId: 1, groupId: 2, day: '2026-12-10', page: 'cat:9' });
    });

    it('is nothing when the server answers it has none', async () => {
        assert.equal(await server({ address: null }).client.addressOf({ storeId: 1, groupId: 0, day: '2026-12-10', page: 'home' }, signal()), null);
    });

    it('is refused when the answer is no address', async () => {
        await assert.rejects(
            server({ address: 7 }).client.addressOf({ storeId: 1, groupId: 0, day: '2026-12-10', page: 'home' }, signal()),
            (error: unknown) => isContractError(error),
        );
    });
});
