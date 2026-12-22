/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The lines the catalogue fills in under a part in the tree. A group of subcategories is drawn with one for each
 * category it brings, with the products the category holds and, for a group of two levels, how many categories stand
 * below it; or one line that says why it brings none. An item that opens a tab for each subcategory of a category is
 * drawn with one line naming that category and how many tabs it makes now.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import { categoriesOfGroup, categoriesUsedBy } from '../domain/group-categories.ts';
import type { Descriptions } from '../domain/kind-descriptions.ts';
import { tabsOf, type TabSource } from '../domain/tab-source.ts';
import type { Part } from '../domain/tree.ts';
import type { AutoRow, GroupLines } from './tree-layout.ts';

/** How what a line says of a category reads one thing after another. */
const AND = ' · ';

/** The deepest a group lists: its categories, and the ones standing under each. */
const TWO_LEVELS = 2;

/** The line under an item that opens tabs: the category they are made from, or the top level, and how many. */
function tabsLine(t: Translator['t'], item: Part, tabs: TabSource): Pick<AutoRow, 'key' | 'name' | 'sub'> {
    return {
        key: `${item.id}:tabs`,
        name: tabs.kind === 'category' ? t('editor.tree.tabs.of', tabs.name) : t('editor.tree.tabs.top'),
        sub: t('editor.tree.tabs.now', tabs.count),
    };
}

export function groupLinesOf(
    { t, tn }: Translator,
    descriptions: Descriptions,
    catalogue: Catalogue,
    view: string
): GroupLines {
    return (group, siblings) => {
        const tabs = tabsOf(descriptions, catalogue, group);
        if (tabs !== null) {
            return [tabsLine(t, group, tabs)];
        }
        const brought = categoriesOfGroup(catalogue, group, categoriesUsedBy(descriptions, siblings), view);
        if (brought.length === 0) {
            return [{
                key: `${group.id}:none`,
                name: t(group.values['rest'] === true ? 'editor.tree.group.emptyRest' : 'editor.tree.group.empty'),
                sub: '',
            }];
        }
        const depth = group.values['depth'];
        const twoLevels = typeof depth === 'number' && depth >= TWO_LEVELS;

        return brought.map((category) => ({
            key: `${group.id}:${String(category.id)}`,
            name: category.name,
            sub: [
                tn('editor.form.reference.products', category.products),
                ...(twoLevels && category.below > 0 ? [t('editor.tree.group.below', category.below)] : []),
            ].join(AND),
        }));
    };
}
