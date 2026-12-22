/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the pane of a part calls it. The tree names a part by what it holds or leads to; a pane also has to say that a
 * part has no name yet, and how wide the column it is about stands.
 */
import type { Translator } from '@hryvinskyi/admin-ui';
import { CATEGORY_GROUP_KIND } from '../domain/category-group.ts';
import { spanOf } from '../domain/column-widths.ts';
import { takesTheRest } from '../domain/group-categories.ts';
import { partKind, titleFieldOf, type Descriptions, type KindDescription } from '../domain/kind-descriptions.ts';
import type { LinkedThings } from '../domain/linked-things.ts';
import { typedTitleOf } from '../domain/part-title.ts';
import type { InspectorScreens } from '../domain/preview-frame.ts';
import { locate, type Part } from '../domain/tree.ts';
import { rowName } from './tree-row-words.ts';
import { partTitle } from './tree-layout.ts';

/** What the names are read from: the shop's own names, the store view looked at, and the screen the widths are of. */
export interface Naming {
    readonly linked: LinkedThings;
    readonly view: string;
    readonly screens?: InspectorScreens | null | undefined;
    /** The top level of the menu, which says whether a group of the bar stands beside items of its categories. */
    readonly bar?: readonly Part[] | undefined;
}

/** Whether a part of this kind is named by what it leads to, so that one with no name has nothing to be called. */
const namedByItsLink = (kind: KindDescription | null): boolean =>
    kind !== null && titleFieldOf(kind)?.fallbackField !== undefined;

export function partHeading(
    t: Translator['t'],
    descriptions: Descriptions,
    part: Part,
    { linked, view, screens, bar }: Naming
): string {
    const kind = partKind(descriptions, part.kind);
    if (kind?.placeOfChildren === 'column' && screens) {
        return t('editor.form.column', spanOf(part.values, screens));
    }
    const later = bar === undefined ? part.values['rest'] === true : takesTheRest(descriptions, bar, part);
    if (part.kind === CATEGORY_GROUP_KIND && later && typedTitleOf(descriptions, part, view) === null) {
        return t('editor.form.restGroup');
    }
    if (namedByItsLink(kind) && partTitle(descriptions, part, linked, view) === null) {
        return t('editor.form.untitled');
    }

    return rowName(t, descriptions, part, linked, view, bar);
}

/** What the preview says over a chosen block that the shop keeps in step with the catalogue. */
const FOLLOWING: Readonly<Record<string, string>> = {
    [CATEGORY_GROUP_KIND]: 'editor.mark.group',
    filter: 'editor.mark.filter',
};

/** What the preview says over the chosen part: what kind of block it is, and nothing over an item or a column. */
export function partMark(t: Translator['t'], descriptions: Descriptions, part: Part): string {
    const kind = partKind(descriptions, part.kind);
    if (kind !== null && (kind.submenuField !== null || kind.placeOfChildren === 'column')) {
        return '';
    }
    const following = FOLLOWING[part.kind];

    return following === undefined ? kind?.label ?? part.kind : t(following);
}

/** The word beside the heading: what kind of part it is, an item inside a submenu being only a link there. */
export function partBadge(t: Translator['t'], descriptions: Descriptions, parts: readonly Part[] | undefined, part: Part): string {
    const kind = partKind(descriptions, part.kind);
    const holder = locate(parts ?? [], part.id)?.parentId ?? null;

    return kind !== null && kind.submenuField !== null && holder !== null
        ? t('editor.form.linkItem')
        : kind?.label ?? part.kind;
}
