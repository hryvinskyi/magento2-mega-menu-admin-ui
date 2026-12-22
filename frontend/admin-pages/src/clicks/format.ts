/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { localeTag, useKit, usePage, type Translator } from '@hryvinskyi/admin-ui';
import { useMemo } from 'preact/hooks';
import type { Words } from './wording/words.ts';

/** English puts the day before the month here, as every page of the module does. */
function dated(locale: string, options: Intl.DateTimeFormatOptions) {
    const tag = localeTag(locale);
    const format = new Intl.DateTimeFormat(tag?.startsWith('en') ? 'en-GB' : tag, { ...options, timeZone: 'UTC' });
    return (date: string) => format.format(Date.parse(date)).replace(',', '');
}

function wordsOf(translator: Translator, locale: string): Words {
    const { t, tn, n, list } = translator;
    const share = (digits: number, signDisplay: 'auto' | 'exceptZero' = 'auto') => new Intl.NumberFormat(localeTag(locale), {
        style: 'percent', minimumFractionDigits: digits, maximumFractionDigits: digits, signDisplay,
    });
    const shares = { 0: share(0), 1: share(1) };
    const signed = share(1, 'exceptZero');
    const thisYear = dated(locale, { day: 'numeric', month: 'long' });
    const anotherYear = dated(locale, { day: 'numeric', month: 'long', year: 'numeric' });
    return {
        t, tn, n, list,
        day: dated(locale, { day: 'numeric', month: 'short' }),
        weekday: dated(locale, { weekday: 'short', day: 'numeric', month: 'short' }),
        longDay: (date, now) => (date.slice(0, 4) === now.slice(0, 4) ? thisYear : anotherYear)(date),
        percent: (part, digits = 1) => shares[digits].format(part),
        change: part => signed.format(part).replace('-', '−'),
    };
}

export function useFormat(): Words {
    const { locale } = useKit();
    const { translator } = usePage();
    return useMemo(() => wordsOf(translator, locale), [translator, locale]);
}
