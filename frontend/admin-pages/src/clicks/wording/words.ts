/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';

/** The page's phrases with the days and shares of the admin's locale, for the sentences they fill. */
export interface Words extends Pick<Translator, 't' | 'tn' | 'n' | 'list'> {
    /** "19 Oct" */
    day(date: string): string;
    /** "Mon 19 Oct" */
    weekday(date: string): string;
    /** "9 November", with its year when that is not the year of `now` */
    longDay(date: string, now: string): string;
    /** A share with one digit after the point, or with none */
    percent(part: number, digits?: 0 | 1): string;
    /** A share with its sign: "+6.3%" */
    change(part: number): string;
}

/** Whole sentences one after another; an empty one is not said. */
export const sentences = (...said: readonly string[]) => said.filter(Boolean).join(' ');
