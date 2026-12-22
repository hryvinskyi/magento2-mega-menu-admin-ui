/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';

export type Words = Pick<Translator, 't' | 'tn' | 'n' | 'list'>;

const SPELLED = { from: 2, to: 9 };
const LISTED = 4;

/** Two to nine in words, as a sentence spells them; any other number in digits. */
export const numberWord = (count: number, { t, n }: Words) =>
    (count >= SPELLED.from && count <= SPELLED.to ? t('overview.word.' + count) : n(count));

/** The same words at the start of a sentence. */
export function opening(words: string) {
    const [first = '', ...rest] = words;
    return first.toLocaleUpperCase() + rest.join('');
}

/** Names as the page's own sentences list them; a list with commas of its own is joined by the sentence that needs it. */
export const listed = (values: readonly string[], { t }: Pick<Words, 't'>) => {
    const last = values.at(-1) ?? '';
    return values.length < 2 ? last : t('overview.and', values.slice(0, -1).join(', '), last);
};

/** Whole sentences one after another; an empty one is not said. */
export const sentences = (...said: readonly string[]) => said.filter(Boolean).join(' ');

/** The first few of many, and how many more there are; one too many is still said. */
export function some(values: readonly string[], words: Words, shown = LISTED): readonly string[] {
    return values.length <= shown ? values
        : [...values.slice(0, shown), words.tn('overview.more', values.length - shown)];
}
