/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { localeTag } from '@hryvinskyi/admin-ui';

/**
 * A moment the shop stores in UTC, as `2026-11-18 02:20:00`, in the shop's time zone: the day and the time the way the
 * admin's language writes them. Null for no moment.
 */
export function momentOf(stored: string | null, locale: string, zone: string): string | null {
    const moment = stored === null ? Number.NaN : Date.parse(stored.replace(' ', 'T') + 'Z');
    if (Number.isNaN(moment)) return null;
    const language = localeTag(locale);
    const { hour12 } = new Intl.DateTimeFormat(language, { hour: 'numeric' }).resolvedOptions();

    return new Intl.DateTimeFormat(language, {
        day: 'numeric', month: 'short', hour: hour12 ? 'numeric' : '2-digit', minute: '2-digit', timeZone: zone,
    }).format(moment);
}
