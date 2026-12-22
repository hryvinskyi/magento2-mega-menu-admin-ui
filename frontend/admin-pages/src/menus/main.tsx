/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page's entry module and composition root: it starts the island the page host printed as
 * `mega-menu-menus`, reads the page's part of its document, and builds the page's one JSON client and its own client
 * over the document's addresses, the export's download and the browser's saving of a file — the only place that
 * touches the browser's `fetch`, its document and the page's address, read and changed.
 */
import { createPageClient, startIsland, type Logger } from '@hryvinskyi/admin-ui';
import { browserDownloads } from './adapters/browser-files.ts';
import { httpMenuExports } from './adapters/menu-exports.ts';
import { pageMenuBars } from './adapters/menu-bars.ts';
import { pageMenusClient } from './adapters/menus-client.ts';
import { parseMenusDocument } from './adapters/menus-document.ts';
import { laterFindings } from './application/later-findings.ts';
import { MenusIsland } from './ui/MenusIsland.tsx';
import { fontRuler } from '../shared/adapters/font-widths.ts';

export const ISLAND = 'mega-menu-menus';

const logger: Logger = { error: (message: string, detail?: unknown): void => console.error(message, detail) };

const open = (address: string): void => window.location.assign(address);

startIsland({
    name: ISLAND,
    logger,
    mount: (_root, page) => {
        const document = parseMenusDocument(page);
        const client = createPageClient({
            formKey: document.formKey,
            baseUrl: window.location.href,
            fetch: (url, init) => window.fetch(url, init),
        });
        const exports = httpMenuExports({
            url: document.url('export'),
            baseUrl: window.location.href,
            fetch: (url, init) => window.fetch(url, init),
        });
        const bars = pageMenuBars(client, document.url('bars'));
        return (
            <MenusIsland
                document={document}
                client={pageMenusClient(client, document.url, document.data)}
                later={(signal) => laterFindings(bars, fontRuler, signal)}
                exports={exports}
                downloads={browserDownloads(window.document, URL)}
                logger={logger}
                open={open}
            />
        );
    },
});
