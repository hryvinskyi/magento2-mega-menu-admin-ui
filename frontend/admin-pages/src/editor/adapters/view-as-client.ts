/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the screen asks of the `previewAddress` endpoint, over the page's JSON client and the addresses of its
 * document: a POST of the visit's facts, and the answer read before the screen is given any of it.
 *
 * An address the server has none for is an answer, not a fault.
 */
import { at, DEFAULT_DEADLINE_MS, filledText, nullable, record, type JsonClient } from '@hryvinskyi/admin-ui';
import type { AddressAsk, PreviewAddressing } from '../application/view-as.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** The address the `previewAddress` endpoint signed; nothing when it answers it has none. */
export const parseSignedAddress = (value: unknown, path: string): string | null =>
    nullable(record(value, path)['address'], at(path, 'address'), filledText);

export function pageViewAsClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): PreviewAddressing {
    const asking: PreviewAddressing = {
        async addressOf(ask: AddressAsk, signal: AbortSignal): Promise<string | null> {
            const body = { storeId: ask.storeId, groupId: ask.groupId, day: ask.day, page: ask.page };
            const answer = await client.post(url('previewAddress'), body, { signal, timeoutMs: DEFAULT_DEADLINE_MS });

            return parseSignedAddress(answer, '$');
        },
    };

    return Object.freeze(asking);
}
