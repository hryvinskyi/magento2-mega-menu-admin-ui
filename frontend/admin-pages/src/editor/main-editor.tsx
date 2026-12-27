/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor page's entry module and composition root: it starts the island the page host printed as
 * `mega-menu-editor`, reads the page's part of its document, and builds the page's one JSON client, the client over
 * the document's addresses and the browser's own time — the only place that touches the browser's `fetch`, its
 * waits, its clock, the page's address and the messages the page is posted.
 *
 * It is also where another page of the module finds the checks of a stored draft: `storedDraftChecks`.
 */
import { createPageClient, startIsland, type JsonClient, type Logger } from '@hryvinskyi/admin-ui';
import { windowMessages } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { browserClock, browserTimers } from './adapters/browser-time.ts';
import { canvasMeasure } from '../shared/adapters/canvas-measure.ts';
import { pageChecks } from './adapters/checks.ts';
import type { Checking } from './application/checks.ts';
import type { BarType } from './domain/theme-family.ts';
import { pageBlockReading } from './adapters/block-reading.ts';
import { pageCatalogueListing } from './adapters/editor-catalogue.ts';
import { pageEditorClient } from './adapters/editor-client.ts';
import { parseEditorDocument } from './adapters/editor-document.ts';
import { rememberStore } from './adapters/editor-location.ts';
import { pageGroupClient } from './adapters/editor-groups.ts';
import { pageIconFinding } from './adapters/icon-client.ts';
import { amdMediaBrowser, mediaBrowserPictures, pageModuleLoader } from './adapters/media-picture.ts';
import { pagePictureFiles } from './adapters/picture-files-client.ts';
import { pageThingSearch } from './adapters/editor-search.ts';
import { framedPages } from './adapters/preview.ts';
import { amdRuleBuilders } from './adapters/rule-builder.ts';
import { pageRuleClient } from './adapters/rule-client.ts';
import { pageViewAsClient } from './adapters/view-as-client.ts';
import { EditorIsland } from './ui/EditorIsland.tsx';
import { checksOfStoredDraft, type FailedDraftCheck } from './stored-draft-checks.ts';

export const ISLAND = 'mega-menu-editor';

const logger: Logger = { error: (message: string, detail?: unknown): void => console.error(message, detail) };

const pageClient = (formKey: string): JsonClient => createPageClient({
    formKey,
    baseUrl: window.location.href,
    fetch: (url, init) => window.fetch(url, init),
});

/** Measures the bar's own type on a canvas, each font asked for once. */
const pageFonts = (): Checking['fonts'] => {
    const fonts = new Map<BarType, string>();

    return (types, signal) => canvasMeasure(window.document, types, signal, fonts);
};

/** The checks a menu's stored draft fails, over what the shop answers a review of it with. */
export const storedDraftChecks = (
    review: unknown,
    page: { readonly formKey: string; readonly locale: string; readonly signal: AbortSignal }
): Promise<FailedDraftCheck[]> => checksOfStoredDraft(review, {
    client: pageClient(page.formKey), locale: page.locale, signal: page.signal, fonts: pageFonts(), logger,
});

startIsland({
    name: ISLAND,
    logger,
    mount: (_root, page) => {
        const document = parseEditorDocument(page);
        const json = pageClient(document.formKey);
        const client = pageEditorClient(json, document.url);
        const groups = pageGroupClient(json, document.url);
        const viewAs = pageViewAsClient(json, document.url);
        const rules = pageRuleClient(json, document.url);
        const modules = pageModuleLoader(window);

        return (
            <EditorIsland
                document={document}
                onSelectionChange={(store, version) => rememberStore(window, store, version)}
                loading={client}
                saving={client}
                campaigns={client}
                cancelPublish={client.cancelPublish}
                keeping={client}
                checking={{
                    ...pageChecks(json, document.url, document.data.menu.id),
                    fonts: pageFonts(),
                }}
                publishing={client}
                asking={client}
                counting={client}
                searching={pageThingSearch(json, document.url)}
                catalogue={pageCatalogueListing(json, document.url)}
                blocks={pageBlockReading(json, document.url)}
                viewingGroups={groups}
                convertingGroups={groups}
                frames={framedPages}
                messages={windowMessages(window)}
                addressing={viewAs}
                seeing={rules}
                rules={{ reading: rules, builders: amdRuleBuilders(modules) }}
                pictures={mediaBrowserPictures({
                    address: document.data.mediaBrowserUrl,
                    browser: amdMediaBrowser(modules),
                    document: window.document,
                    timers: browserTimers(window),
                })}
                pictureFiles={pagePictureFiles(json, document.url)}
                icons={pageIconFinding(json, document.url)}
                timers={browserTimers(window)}
                clock={browserClock(() => Date.now())}
                logger={logger}
            />
        );
    },
});
