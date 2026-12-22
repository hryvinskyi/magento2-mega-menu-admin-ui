/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { createPageClient, filledText, record, startIsland } from '@hryvinskyi/admin-ui';
import { fontRuler } from '../shared/adapters/font-widths.ts';
import { suggestionsPage } from './page.tsx';

export const ISLAND = 'mega-menu-suggestions';

startIsland({
    name: ISLAND,
    mount: (_root, page) => {
        const client = createPageClient({
            formKey: filledText(record(page, '$')['formKey'], 'formKey'),
            baseUrl: window.location.href,
            fetch: (url, init) => window.fetch(url, init),
        });
        return suggestionsPage(page, client.post, {
            now: () => performance.now(),
            later(callback) {
                const timer = window.setTimeout(callback, 3000);
                return () => window.clearTimeout(timer);
            },
        }, { error: (...said) => console.error(...said) }, fontRuler);
    },
});
