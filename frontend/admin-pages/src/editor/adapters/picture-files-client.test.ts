/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a picture of the media gallery is, as the editor's endpoint answers it: asked by its path, read as its size
 * and weight, nothing for a file the shop cannot show, and refused when the answer is no picture.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPageClient, isContractError, type Fetch, type HttpResponse } from '@hryvinskyi/admin-ui';
import { editorUrl } from '../../test/editor-document-fixtures.ts';
import { pagePictureFiles } from './picture-files-client.ts';

interface Call {
    readonly url: string;
    readonly body: string;
}

function server(body: unknown): { readonly files: ReturnType<typeof pagePictureFiles>; readonly calls: Call[] } {
    const calls: Call[] = [];
    const fetch: Fetch = (url, init): Promise<HttpResponse> => {
        calls.push({ url, body: typeof init.body === 'string' ? init.body : '' });

        return Promise.resolve({ status: 200, redirected: false, text: (): Promise<string> => Promise.resolve(JSON.stringify(body)) });
    };
    const page = createPageClient({ formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/', fetch });

    return { files: pagePictureFiles(page, editorUrl), calls };
}

const signal = (): AbortSignal => new AbortController().signal;

describe('a picture of the media gallery', () => {
    it('is asked by its path at the menu\'s own address, and read as its size and weight', async () => {
        const { files, calls } = server({ picture: { width: 1200, height: 1500, bytes: 86016 } });

        const picture = await files.of('wysiwyg/weekender.jpg', signal());

        assert.deepEqual(picture, { width: 1200, height: 1500, bytes: 86016 });
        assert.ok(calls[0]?.url.startsWith(editorUrl('picture')));
        assert.deepEqual(JSON.parse(calls[0]?.body ?? ''), { path: 'wysiwyg/weekender.jpg' });
    });

    it('is nothing when the shop cannot show the file', async () => {
        assert.equal(await server({ picture: null }).files.of('wysiwyg/notes.txt', signal()), null);
    });

    it('is refused when the answer is no picture', async () => {
        await assert.rejects(
            server({ picture: { width: 'wide', height: 1, bytes: 1 } }).files.of('wysiwyg/a.jpg', signal()),
            (error: unknown) => isContractError(error),
        );
    });
});
