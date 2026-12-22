/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Asks the editor's endpoint what a picture of the media gallery is: in, `{"path"}`; out, `{"picture"}` — its width,
 * height and weight, or null for a file the shop cannot show as a picture.
 */
import { at, DEFAULT_DEADLINE_MS, nullable, record, wholeNumber, type JsonClient } from '@hryvinskyi/admin-ui';
import type { PictureFile, PictureFiles } from '../application/ports.ts';
import type { EditorEndpointName } from './editor-document.ts';

const pictureFile = (value: unknown, path: string): PictureFile => {
    const fields = record(value, path);

    return {
        width: wholeNumber(fields['width'], at(path, 'width')),
        height: wholeNumber(fields['height'], at(path, 'height')),
        bytes: wholeNumber(fields['bytes'], at(path, 'bytes')),
    };
};

export function pagePictureFiles(client: JsonClient, url: (name: EditorEndpointName) => string): PictureFiles {
    const files: PictureFiles = {
        async of(path: string, signal: AbortSignal): Promise<PictureFile | null> {
            const answer = await client.post(url('picture'), { path }, { signal, timeoutMs: DEFAULT_DEADLINE_MS });

            return nullable(record(answer, '$')['picture'], at('$', 'picture'), pictureFile);
        },
    };

    return Object.freeze(files);
}
