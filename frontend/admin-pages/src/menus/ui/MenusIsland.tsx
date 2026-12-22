/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page with what its components read: the page's wording in the admin's locale (the kit's), and the
 * addresses of the screens the admin may open. `open` goes to another screen of the admin; `exports` asks the server
 * for an export and `downloads` saves a file.
 */
import type { JSX } from 'preact';
import { useMemo } from 'preact/hooks';
import { createPageTranslator, PageProvider, useKit, type Logger } from '@hryvinskyi/admin-ui';
import { storeViewsOf, type MenusDocument } from '../adapters/menus-document.ts';
import type { Downloads, FindLaterFindings, MenuExports, MenusPageClient } from '../application/ports.ts';
import { MenusPage } from './MenusPage.tsx';

export interface MenusIslandProps {
    readonly document: MenusDocument;
    readonly client: MenusPageClient;
    readonly later: FindLaterFindings;
    readonly exports: MenuExports;
    readonly downloads: Downloads;
    readonly logger: Logger;
    readonly open: (address: string) => void;
}

export function MenusIsland({ document, client, later, exports, downloads, logger, open }: MenusIslandProps): JSX.Element {
    const { locale } = useKit();
    const page = useMemo(() => ({
        translator: createPageTranslator(locale, document.phrases, logger),
        link: document.link,
    }), [locale, document, logger]);
    const stores = useMemo(() => storeViewsOf(document), [document]);
    const transfers = useMemo(() => ({ exports, downloads }), [exports, downloads]);
    return (
        <PageProvider page={page}>
            <MenusPage
                shell={document.shell}
                stores={stores}
                mayChange={document.allows('menus')}
                client={client}
                later={later}
                transfers={transfers}
                logger={logger}
                open={open}
            />
        </PageProvider>
    );
}
