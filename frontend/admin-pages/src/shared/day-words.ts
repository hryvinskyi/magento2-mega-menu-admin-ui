/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { localeTag } from '@hryvinskyi/admin-ui';

const ENGLISH = 'en-GB';

/**
 * A day as a person reads it in the admin's locale: the day of the month and the short name of the month, after the
 * short name of the weekday where it is asked for. A day of another year than today's says its year too, so that a
 * date a year away is not taken for the near one. English is written day first, as the server writes its dates.
 *
 * @param today The day, of the calendar as every day here, that says which year goes without saying, `YYYY-MM-DD`.
 * @returns Nothing for a day the calendar does not have.
 */
export function dayWords(locale: string, today: string, weekday = false): (day: string) => string {
    const tag = localeTag(locale);
    const written = (year: boolean): Intl.DateTimeFormat => new Intl.DateTimeFormat(tag?.startsWith('en') ? ENGLISH : tag, {
        day: 'numeric',
        month: 'short',
        timeZone: 'UTC',
        ...(weekday ? { weekday: 'short' } : {}),
        ...(year ? { year: 'numeric' } : {}),
    });

    return (day) => {
        const moment = Date.parse(day + 'T00:00Z');

        return Number.isNaN(moment) ? ''
            : written(day.slice(0, 4) !== today.slice(0, 4)).format(moment).replace(',', '');
    };
}
