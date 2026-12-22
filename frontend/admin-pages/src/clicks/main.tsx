/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { startIsland } from '@hryvinskyi/admin-ui';
import { clicksPage } from './page.tsx';

export const ISLAND = 'mega-menu-clicks';

function save(name: string, text: string) {
    const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }));
    try {
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = name;
        anchor.click();
    } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

startIsland({
    name: ISLAND,
    mount: (_root, page) => clicksPage(page, href => window.location.assign(href), save, {
        error: message => console.error(message),
    }),
});
