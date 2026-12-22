/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree reads: the name a part is called by there, and the quieter word after it that says what the
 * part opens, how wide it is, or what kind of part it is.
 *
 * A row calls a part as the shop's storefront would show it, which is shorter than the other panes need: a column is
 * named by what it holds, and a group of subcategories nobody titled by what it is over. The word after the name is
 * for what the name does not say, so it is empty where the name already says it.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import { CATEGORY_GROUP_KIND } from '../domain/category-group.ts';
import { spanOf } from '../domain/column-widths.ts';
import { takesTheRest } from '../domain/group-categories.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import { partKind, submenuShape, type Descriptions } from '../domain/kind-descriptions.ts';
import { NOTHING_LINKED, type LinkedThings } from '../domain/linked-things.ts';
import { leadingKindOf, leadingReferenceOf, typedTitleOf } from '../domain/part-title.ts';
import { CATEGORY_REFERENCE_KIND } from '../domain/reference-kinds.ts';
import type { Part } from '../domain/tree.ts';
import { partName } from './tree-layout.ts';

type Translate = Translator['t'];

/** The place the parts inside a part stand in when the part is a column of a panel. */
const COLUMN_PLACE = 'column';

/** The field of a column holding how many twelfths of the panel it takes. */
const COLUMN_WIDTH_FIELD = 'w';

/** The kind of block that draws the products of a category, and the field that says which of them. */
const PRODUCTS_KIND = 'products';
const PRODUCTS_SOURCE_FIELD = 'src';

/** The kinds of reference a group of subcategories is over, besides a category, with the phrase that names each. */
const GROUP_OVER: ReadonlyMap<string, string> = new Map([
    ['root', 'editor.tree.group.top'],
    ['tab', 'editor.tree.group.tab'],
]);

/** What each shape of submenu is called beside its item; a shape that opens nothing is called nothing. */
const SUBMENU_WORDS: ReadonlyMap<string, string | null> = new Map([
    ['none', null],
    ['drop', 'editor.tree.sub.drop'],
    ['mega', 'editor.tree.sub.mega'],
    ['tabs', 'editor.tree.sub.tabs'],
]);

/** What each source of the products of a block is called. */
const SOURCE_WORDS: ReadonlyMap<string, string> = new Map([
    ['new', 'editor.tree.source.new'],
    ['sale', 'editor.tree.source.sale'],
    ['best', 'editor.tree.source.best'],
]);

/** How the names of what a column holds read one after another. */
const AMONG = ', ';

const kindLabel = (descriptions: Descriptions, part: Part): string => partKind(descriptions, part.kind)?.label ?? part.kind;

const isColumn = (descriptions: Descriptions, part: Part): boolean =>
    partKind(descriptions, part.kind)?.placeOfChildren === COLUMN_PLACE;

function groupName(
    t: Translate, descriptions: Descriptions, part: Part, linked: LinkedThings, bar: readonly Part[] | undefined
): string {
    if (bar === undefined ? part.values['rest'] === true : takesTheRest(descriptions, bar, part)) {
        return t('editor.tree.group.rest');
    }
    const over = leadingKindOf(descriptions, part);
    if (over === CATEGORY_REFERENCE_KIND) {
        const category = linked(leadingReferenceOf(descriptions, part) ?? undefined);

        return category === null ? kindLabel(descriptions, part) : t('editor.tree.group.of', category.name);
    }
    const phrase = over === null ? undefined : GROUP_OVER.get(over);

    return phrase === undefined ? kindLabel(descriptions, part) : t(phrase);
}

/**
 * What the tree calls a part: its own title, as the store view under `view` reads it, when somebody typed one;
 * otherwise what it is, by the part's own words — the thing an item leads to, what a column holds, what a group of
 * subcategories is over.
 *
 * @param bar The top level of the menu the part is in, where a group at the end of it can take in what the items leave;
 *     left out for a part that is in no menu any more.
 */
export function rowName(
    t: Translate,
    descriptions: Descriptions,
    part: Part,
    linked: LinkedThings = NOTHING_LINKED,
    view: string | null = null,
    bar?: readonly Part[]
): string {
    const typed = typedTitleOf(descriptions, part, view);
    if (typed !== null) {
        return typed;
    }
    if (isColumn(descriptions, part)) {
        return part.children.length === 0
            ? t('editor.tree.column.empty')
            : part.children
                .map((child) => typedTitleOf(descriptions, child, view) ?? kindLabel(descriptions, child))
                .join(AMONG);
    }

    return part.kind === CATEGORY_GROUP_KIND
        ? groupName(t, descriptions, part, linked, bar)
        : partName(descriptions, part, linked, view);
}

function submenuWord(t: Translate, descriptions: Descriptions, code: unknown): string {
    if (typeof code !== 'string') {
        return '';
    }
    const phrase = SUBMENU_WORDS.get(code);
    if (phrase === undefined) {
        return submenuShape(descriptions, code)?.label ?? '';
    }

    return phrase === null ? '' : t(phrase);
}

/**
 * The quieter word after a row's name: what an item opens, the width of a column, where a block of products takes
 * them from, and the kind of any other part somebody titled; nothing where the name already says it.
 */
export function rowSub(t: Translate, descriptions: Descriptions, part: Part, view: string | null = null, screens?: InspectorScreens | null): string {
    const kind = partKind(descriptions, part.kind);
    if (isColumn(descriptions, part)) {
        const width = screens ? spanOf(part.values, screens) : part.values[COLUMN_WIDTH_FIELD];

        return typeof width === 'number' ? t('editor.tree.column.width', width) : '';
    }
    if (kind !== null && kind.submenuField !== null) {
        return submenuWord(t, descriptions, part.values[kind.submenuField]);
    }
    if (part.kind === PRODUCTS_KIND) {
        const source = part.values[PRODUCTS_SOURCE_FIELD];
        const phrase = typeof source === 'string' ? SOURCE_WORDS.get(source) : undefined;

        return phrase === undefined ? kindLabel(descriptions, part) : t('editor.tree.products', t(phrase));
    }

    return typedTitleOf(descriptions, part, view) === null ? '' : kindLabel(descriptions, part);
}
