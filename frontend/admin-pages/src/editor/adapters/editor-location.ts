/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

export function rememberStore(browser: Window, store: number, version?: number): void {
    const url = new URL(browser.location.href);
    url.searchParams.set('store', String(store));
    if (version !== undefined) url.searchParams.set('version', String(version));
    browser.history.replaceState(browser.history.state, '', url.href);
}
