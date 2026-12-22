/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a part says of itself before the shop is asked anything: the title somebody typed for it, as a store view
 * reads it, and the reference its kind lets it take its name from when none was typed.
 *
 * A store view reads the title typed for it, else the one typed for every store view, which is the storefront's own
 * order. Views that share the default language edit shared wording unless this field has its own override.
 */
import { CATEGORY_GROUP_KIND, LISTED_UNDER } from './category-group.ts';
import { DEFAULT_STORE_VIEW } from './field-values.ts';
import { partKind, titleFieldOf, type Descriptions } from './kind-descriptions.ts';
import { isFields, REFERENCE_KIND_FIELD, withField, type Fields, type StoredObject, type StoredValue } from './stored-values.ts';
import type { Part } from './tree.ts';

/** Where a locale names its language: before the first underscore, as in `de_DE`. */
const LANGUAGE_END = '_';

/** A store view as far as the wording of titles goes. */
export interface TitleView {
    /** The key the store view's own title is typed under. */
    readonly code: string;
    /** Whether new wording is shared with the default store view. */
    readonly defaultWording: boolean;
}

/** Store overrides belong to individual title maps, including headings, buttons and alternative text. */
export function editableTitleKey(view: TitleView, titles: StoredValue | undefined): string {
    return !view.defaultWording || (isFields(titles) && Object.hasOwn(titles, view.code)) ? view.code : DEFAULT_STORE_VIEW;
}

/** The wording of a store view, with its name and the name of the shop's default store view beside it. */
export interface StoreWording extends TitleView {
    readonly name: string;
    readonly defaultName: string;
}

/** What the wording of a store view is told from. */
export interface WordedStore {
    readonly id: number;
    readonly code: string;
    readonly name: string;
    /** The locale its storefront speaks, as `de_DE`. */
    readonly locale: string;
    readonly isDefault: boolean;
}

/**
 * The reference a part is called after on this screen though nothing stands in for its title: a group whose heading
 * is left empty prints none, and is still told from another group by the category it lists.
 */
const CALLED_AFTER: ReadonlyMap<string, string> = new Map([[CATEGORY_GROUP_KIND, LISTED_UNDER]]);

const isReference = (value: StoredValue | undefined): value is StoredObject =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

const written = (value: unknown): string | null => (typeof value === 'string' && value !== '' ? value : null);

/** The titles typed for the part, by the key of the store view each is for; null when its kind keeps none. */
function titlesOf(descriptions: Descriptions, part: Part): Fields | null {
    const kind = partKind(descriptions, part.kind);
    const field = kind === null ? null : titleFieldOf(kind);
    if (field === null) {
        return null;
    }
    const titles: unknown = part.values[field.name];

    return isFields(titles) ? titles : null;
}

/**
 * The title somebody typed for the part. Read in a store view (`view`, the key its own title is typed under), it is
 * the one typed for that store view, else the one typed for every store view; read in none, the one typed for every
 * store view, else the first there is. Null when none applies, and when the part's kind describes no field of titles.
 */
export function typedTitleOf(descriptions: Descriptions, part: Part, view: string | null = null): string | null {
    const titles = titlesOf(descriptions, part);
    if (titles === null) {
        return null;
    }
    if (view !== null) {
        return written(titles[view]) ?? written(titles[DEFAULT_STORE_VIEW]);
    }

    return written(titles[DEFAULT_STORE_VIEW]) ?? Object.values(titles).map(written).find((title) => title !== null) ?? null;
}

/**
 * Whether the part is untranslated in a store view: it has a title for every store view, the store view speaks
 * another language than the default one, and nothing is typed for it, so the default title shows there.
 */
export function untranslatedIn(descriptions: Descriptions, part: Part, view: TitleView): boolean {
    const titles = titlesOf(descriptions, part);

    return !view.defaultWording
        && titles !== null
        && written(titles[DEFAULT_STORE_VIEW]) !== null
        && written(titles[view.code]) === null;
}

const languageOf = (locale: string): string => locale.split(LANGUAGE_END)[0] ?? locale;

/**
 * The wording a store view reads titles in: its own unless it is the shop's default store view or speaks its
 * language. A store view the list does not hold reads the title of every store view.
 */
export function wordingOf(stores: readonly WordedStore[], storeId: number | null): StoreWording {
    const fallback = stores.find((store) => store.isDefault) ?? stores[0];
    const defaultName = fallback?.name ?? '';
    const store = stores.find((candidate) => candidate.id === storeId);
    if (store === undefined) {
        return { code: DEFAULT_STORE_VIEW, defaultWording: true, name: defaultName, defaultName };
    }
    const defaultWording = store.isDefault
        || (fallback !== undefined && languageOf(store.locale) === languageOf(fallback.locale));

    return { code: store.code, defaultWording, name: store.name, defaultName };
}

/**
 * The title a copy of the part is told from the part by: the one typed for every store view, on a part that opens or
 * may open a submenu, as an item does. Null for an item named by what it leads to, whose name is not its own to
 * change, and for every other part, whose title is a heading rather than a name.
 */
export function titleToCopy(descriptions: Descriptions, part: Part): string | null {
    const submenu = partKind(descriptions, part.kind)?.submenuField ?? null;

    return submenu === null ? null : written(titlesOf(descriptions, part)?.[DEFAULT_STORE_VIEW]);
}

/** The part with this title for every store view, the ones typed for single store views kept as they are. */
export function titledAs(descriptions: Descriptions, part: Part, title: string): Part {
    const kind = partKind(descriptions, part.kind);
    const field = kind === null ? null : titleFieldOf(kind);

    return field === null ? part : {
        ...part,
        values: withField(part.values, field.name, { ...titlesOf(descriptions, part), [DEFAULT_STORE_VIEW]: title }),
    };
}

/**
 * The reference a part nobody typed a title for is called after: the one its title stands in for, or the category a
 * group lists. Null for a part with none.
 */
export function leadingReferenceOf(descriptions: Descriptions, part: Part): StoredObject | null {
    const kind = partKind(descriptions, part.kind);
    const field = (kind === null ? undefined : titleFieldOf(kind)?.fallbackField) ?? CALLED_AFTER.get(part.kind);
    const lead = field === undefined ? undefined : part.values[field];

    return isReference(lead) ? lead : null;
}

/** The code of the kind of reference the part leads by, or null when it leads by none. */
export function leadingKindOf(descriptions: Descriptions, part: Part): string | null {
    const code = leadingReferenceOf(descriptions, part)?.[REFERENCE_KIND_FIELD];

    return typeof code === 'string' ? code : null;
}
