/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's entry module and composition root: it starts the island the page host printed as
 * `mega-menu-editor`, reads the page's part of its document, and builds the page's one JSON client, the client over
 * the document's addresses and the browser's own time — the only place that touches the browser's `fetch`, its
 * waits, its clock and the page's address.
 */
import { createPageClient, startIsland, type Logger } from '@hryvinskyi/admin-ui';
import { browserClock, browserTimers } from './adapters/browser-time.ts';
import { pageEditorClient } from './adapters/editor-client.ts';
import { parseEditorDocument } from './adapters/editor-document.ts';
import { framedPages } from './adapters/preview.ts';
import { EditorIsland } from './ui/EditorIsland.tsx';

export const ISLAND = 'mega-menu-editor';

const logger: Logger = { error: (message: string, detail?: unknown): void => console.error(message, detail) };

startIsland({
    name: ISLAND,
    logger,
    mount: (_root, page) => {
        const document = parseEditorDocument(page);
        const client = pageEditorClient(
            createPageClient({
                formKey: document.formKey,
                baseUrl: window.location.href,
                fetch: (url, init) => window.fetch(url, init),
            }),
            document.url
        );

        return (
            <EditorIsland
                document={document}
                loading={client}
                saving={client}
                frames={framedPages}
                timers={browserTimers(window)}
                clock={browserClock(() => Date.now())}
                logger={logger}
            />
        );
    },
});
