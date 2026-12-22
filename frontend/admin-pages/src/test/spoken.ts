/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Translator } from '@hryvinskyi/admin-ui';

const said = (key: string, params: readonly unknown[]) => params.length ? key + '(' + params.join('|') + ')' : key;

/** A translator that answers with the phrase asked for and what fills it, so a test states which sentence is said. */
export const spoken: Translator = {
    t: (key, ...params) => said(key, params),
    tn: (key, count, ...params) => said(key + (count === 1 ? '.one' : '.other'), [count, ...params]),
    n: String,
    list: values => values.join('+'),
};
