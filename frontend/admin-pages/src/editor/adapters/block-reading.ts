/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { at, items, READ_DEADLINE_MS, record, text, wholeNumber, type JsonClient } from '@hryvinskyi/admin-ui';
import type { BlockReading } from '../application/ports.ts';
import type { EditorEndpointName } from './editor-document.ts';

export function pageBlockReading(client: JsonClient, url: (key: EditorEndpointName) => string): BlockReading {
    return {
        async products(query, signal) {
            const answer = record(await client.post(url('rightNow'), { ...query }, { signal, timeoutMs: READ_DEADLINE_MS }), '$');
            if (answer['refusal'] !== null) {
                throw new Error('The product source refused the selection.');
            }

            return items(answer['products'], at('$', 'products'), (value, path) =>
                text(record(value, path)['name'], at(path, 'name')));
        },
        async values({ storeId, categoryId, attribute }, signal) {
            const address = url('filterValues');
            const query = new URLSearchParams({ storeId: String(storeId), categoryId: String(categoryId), attribute });
            const answer = record(await client.get(address + (address.includes('?') ? '&' : '?') + query, {
                signal, timeoutMs: READ_DEADLINE_MS,
            }), '$');

            return items(answer['values'], at('$', 'values'), (value, path) => {
                const row = record(value, path);

                return { label: text(row['label'], at(path, 'label')), count: wholeNumber(row['count'], at(path, 'count')) };
            });
        },
    };
}
