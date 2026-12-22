/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { Catalogue } from './catalogue-rows.ts';
import { isObject } from './field-values.ts';
import type { Descriptions } from './kind-descriptions.ts';
import type { StoredValue } from './stored-values.ts';
import { opensTabs, tabCategories } from './tab-source.ts';
import { locate, type Part } from './tree.ts';

export function blockCategory(
    descriptions: Descriptions, parts: readonly Part[], part: Part, catalogue: Catalogue,
    reference: StoredValue | undefined, selected: number | null
) {
    const top = parts.find((one) => locate([one], part.id));
    const tabs = top && opensTabs(descriptions, top)
        ? tabCategories(catalogue, top.values['src'])
        : null;
    const open = tabs?.find((one) => one.id === selected) ?? tabs?.[0];
    const byTab = isObject(reference) && reference['k'] === 'tab';
    const resolved = byTab && open ? { k: 'cat', id: open.id } : reference;
    const id = isObject(resolved) ? resolved['id'] : undefined;
    const category = catalogue.categories.find((one) => one.id === id);
    const whole = isObject(resolved) && resolved['k'] === 'root';

    return { tabs, byTab, resolved, category, whole };
}
