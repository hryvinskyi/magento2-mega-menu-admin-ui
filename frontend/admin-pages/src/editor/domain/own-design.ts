/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's own design as the island holds it: the object kept under the part's field `ds`, which holds only what the
 * part sets itself. A value that says nothing takes its key out, an object left empty goes with its last value, and a
 * design left empty is taken off the part, so what is stored never carries a key that restates what the menu says.
 *
 * Words for what a part sets are codes here, never English: the screen words each code with the page's phrases.
 */
import { isObject } from './field-values.ts';
import type { StoredObject, StoredValue } from './stored-values.ts';

/** The field of a part that holds its own design. */
export const DESIGN_FIELD = 'ds';

/** The field of an item that marks it as highlighted: its title in the menu's accent. */
export const HIGHLIGHT_FIELD = 'hl';

/** The key of a design that holds the colour of an item's title. */
export const TITLE_COLOUR = 'c';

/** The older word an item's title colour may hold for the accent; read, never written. */
const ACCENT_WORD = 'accent';

/** The design a part holds; none when the part holds no design or holds something other than an object. */
export function designOf(values: StoredObject): StoredObject {
    const design = values[DESIGN_FIELD];

    return isObject(design) ? design : {};
}

/** The part's fields with `design` as its own design, or without one once the design is empty. */
export function withDesign(values: StoredObject, design: StoredObject): StoredObject {
    const { [DESIGN_FIELD]: _replaced, ...rest } = values;

    return Object.keys(design).length === 0 ? rest : { ...rest, [DESIGN_FIELD]: design };
}

/** The key of a path, and the key inside it when the path goes into an object (`h.c`). */
function splitPath(path: string): readonly [string, string | null] {
    const dot = path.indexOf('.');

    return dot === -1 ? [path, null] : [path.slice(0, dot), path.slice(dot + 1)];
}

/** The value a design holds at `path`; undefined where it holds none. */
export function valueAt(design: StoredObject, path: string): StoredValue | undefined {
    const [key, inside] = splitPath(path);
    const value = design[key];
    if (inside === null) {
        return value;
    }

    return isObject(value) ? value[inside] : undefined;
}

/** Whether a value says nothing a design would store. */
const saysNothing = (value: StoredValue | undefined): boolean =>
    value === undefined || value === null || value === '' || value === false;

/** The fields with `key` set to `value`, or without `key` when the value says nothing. */
function withKey(fields: StoredObject, key: string, value: StoredValue | undefined): StoredObject {
    const { [key]: _replaced, ...rest } = fields;

    return value === undefined || saysNothing(value) ? rest : { ...rest, [key]: value };
}

/** The lower padding follows the sides' padding the way the engine reads them: it stays only beside the same value. */
function withLowerPadding(before: StoredObject, written: StoredObject): StoredObject {
    const sides = written['px'];
    if (sides === undefined) {
        return withKey(written, 'py', undefined);
    }

    return 'py' in before ? { ...written, py: sides } : written;
}

/** The design with the value at `path` set. A value that says nothing takes the key out, and an emptied object goes. */
export function withValue(design: StoredObject, path: string, value: StoredValue | undefined): StoredObject {
    const [key, inside] = splitPath(path);
    if (inside !== null) {
        const held = design[key];
        const updated = withKey(isObject(held) ? held : {}, inside, value);

        return withKey(design, key, Object.keys(updated).length === 0 ? undefined : updated);
    }
    const written = withKey(design, key, value);

    return key === 'px' ? withLowerPadding(design, written) : written;
}

/** Whether a stored value, or anything inside it, says something: a padding of nothing does not. */
function says(value: StoredValue): boolean {
    if (isObject(value)) {
        return Object.values(value).some(says);
    }

    return !saysNothing(value) && value !== 0;
}

/** Whether the design sets anything: padding of nothing and objects left empty do not count. */
export const hasOwnDesign = (design: StoredObject): boolean => Object.values(design).some(says);

/** What a design may set, in the words the screen lists them in. */
export type DesignWord =
    | 'colour'
    | 'background'
    | 'type'
    | 'spacing'
    | 'shape'
    | 'icon'
    | 'picture'
    | 'heading'
    | 'links'
    | 'panel';

/** The keys of a design that belong to each word, and so the order the words come in; the mark beside the title goes before the heading. */
const WORD_KEYS: readonly (readonly [DesignWord | null, readonly string[]])[] = [
    ['colour', ['c', 'ch']],
    ['background', ['bg', 'bgh']],
    ['type', ['fs', 'fw', 'tt']],
    ['spacing', ['px', 'py', 'gap']],
    ['shape', ['r', 'line']],
    [null, ['ic']],
    ['heading', ['h']],
    ['links', ['l']],
    ['panel', ['panel']],
];

/** Whether the design holds a key, and something inside it when the key holds an object. */
function holds(design: StoredObject, key: string): boolean {
    const value = design[key];

    return value !== undefined && (!isObject(value) || Object.keys(value).length > 0);
}

/** The word for what stands beside the title: a picture when the record names one, an icon otherwise. */
const besideWord = (design: StoredObject): DesignWord => {
    const beside = design['ic'];

    return isObject(beside) && beside['k'] === 'img' ? 'picture' : 'icon';
};

/** Which groups of the design the part sets, each named once, in the order the tree's mark lists them. */
export function ownDesignWords(design: StoredObject): readonly DesignWord[] {
    const words: DesignWord[] = [];
    for (const [word, keys] of WORD_KEYS) {
        if (keys.some((key) => holds(design, key))) {
            words.push(word ?? besideWord(design));
        }
    }

    return words;
}

/** How the title of an item is coloured: the menu's colour, the accent, or a colour of its own. */
export type TitleChoice = 'menu' | 'accent' | 'own';

/** The title as the data says: its own colour when the design holds one, the accent for a highlighted item. */
export function titleChoiceOf(design: StoredObject, highlighted: boolean): TitleChoice {
    const colour = design[TITLE_COLOUR];
    if (typeof colour === 'string' && colour !== ACCENT_WORD && colour !== '') {
        return 'own';
    }

    return colour === ACCENT_WORD || highlighted ? 'accent' : 'menu';
}

/** A design and what the item's highlight becomes beside it; null leaves the highlight as the part holds it. */
export interface TitleChange {
    readonly design: StoredObject;
    readonly highlighted: boolean | null;
}

/**
 * The design and highlight a choice of title leaves. The accent is the highlight and never a colour written into the
 * design, because the engine refuses a colour that is not six hex digits; a colour of its own starts from the one the
 * title shows now.
 */
export function withTitleChoice(design: StoredObject, choice: TitleChoice, shown: string): TitleChange {
    if (choice === 'own') {
        return { design: withValue(design, TITLE_COLOUR, shown), highlighted: null };
    }

    return { design: withValue(design, TITLE_COLOUR, undefined), highlighted: choice === 'accent' };
}
