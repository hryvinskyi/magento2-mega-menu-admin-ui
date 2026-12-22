/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Shop } from '../document.ts';
import { numberWord, sentences, type Words } from './words.ts';

type Bar = Pick<Shop, 'categories' | 'leftOut'>;

/**
 * What the theme shows today, and that the module writes exactly that; the example is a category the shop has. A menu
 * that leaves out what has nothing in stock is not exactly that, so the shop is told what will be missing.
 */
export function introLine({ categories, leftOut }: Bar, { t, tn }: Words) {
    if (!categories.length) return t('overview.introNone');
    if (leftOut) return sentences(t('overview.introStock'), tn('overview.introLeftOut', leftOut));
    const holder = categories.find(category => category.children.length > 0);
    return holder ? tn('overview.intro', categories.length, holder.name)
        : tn('overview.introFlat', categories.length, categories[0]?.name ?? '');
}

/** How many published versions the shop keeps; none is a shop that keeps them all. */
export const keptLine = (kept: number, { t, tn }: Words) =>
    (kept ? tn('overview.historyLimit', kept) : t('overview.historyNote'));

export const sameItemsLine = ({ categories, leftOut }: Bar, words: Words) => (categories.length && !leftOut
    ? words.tn('overview.group', categories.length, numberWord(categories.length, words)) : words.t('overview.groupNone'));
