/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { startIsland } from '@hryvinskyi/admin-ui';
import { overviewPage } from './page.tsx';

export const ISLAND = 'mega-menu-overview';

startIsland({
    name: ISLAND,
    mount: (_root, page) => overviewPage(page, href => window.location.assign(href), {
        error: message => console.error(message),
    }),
});
