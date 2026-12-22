/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { createPageClient, filledText, record, startIsland } from '@hryvinskyi/admin-ui';
import { versionsPage } from './page.tsx';

export const ISLAND = 'mega-menu-versions';

startIsland({
    name: ISLAND,
    mount: (_root, page) => {
        const client = createPageClient({
            formKey: filledText(record(page, '$')['formKey'], 'formKey'),
            baseUrl: window.location.href,
            fetch: (url, init) => window.fetch(url, init),
        });
        return versionsPage(page, client.post, href => window.location.assign(href), {
            error: message => console.error(message),
        });
    },
});
