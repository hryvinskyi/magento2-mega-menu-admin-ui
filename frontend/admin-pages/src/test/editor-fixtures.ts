/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor's tests stand on: the descriptions a shop's kinds answer with, written here as the engine's own
 * kinds publish them, and the stored document of a draft read into a tree.
 *
 * The builders below are the shape of the server's description factory — one call per thing a field holds — so a
 * fixture and the kind it stands for read alike. A kind the shop has but no screen can edit (`stars`) is in no
 * list: that is what a kind describing itself as nothing looks like to the island.
 */
import type {
    Descriptions,
    FieldDescription,
    FieldType,
    KindDescription,
    Place,
    ReferenceDescription,
    StartingPart,
    SubmenuDescription,
} from '../editor/domain/kind-descriptions.ts';
import type { StoredObject, StoredValue } from '../editor/domain/stored-values.ts';
import { parseTree } from '../editor/domain/tree-document.ts';
import type { Tree } from '../editor/domain/tree.ts';

/** A field with nothing but its name and what it holds; every limit answers nothing. */
const plain = (name: string, type: FieldType): FieldDescription => ({
    name,
    label: name,
    type,
    required: false,
    maxLength: null,
    minimum: null,
    maximum: null,
    choices: [],
    referenceKinds: [],
    fields: [],
    keyField: null,
});

const text = (name: string, maxLength: number | null = null, required = false): FieldDescription =>
    ({ ...plain(name, 'text'), maxLength, required });

const flag = (name: string): FieldDescription => plain(name, 'flag');

const wholeNumber = (
    name: string,
    minimum: number | null = null,
    maximum: number | null = null,
    required = false
): FieldDescription => ({ ...plain(name, 'number'), minimum, maximum, required });

const choice = (name: string, values: readonly string[], required = false): FieldDescription =>
    ({ ...plain(name, 'choice'), choices: values.map((value) => ({ value, label: value })), required });

const titles = (name: string, fallbackField: string | null = null): FieldDescription =>
    (fallbackField === null ? plain(name, 'titles') : { ...plain(name, 'titles'), fallbackField });

const reference = (name: string, kinds: readonly string[], required = false): FieldDescription =>
    ({ ...plain(name, 'reference'), referenceKinds: kinds, required });

const rule = (name: string): FieldDescription => plain(name, 'rule');

const screens = (name: string): FieldDescription => plain(name, 'screens');

const widths = (name: string): FieldDescription => plain(name, 'widths');

const records = (name: string, fields: readonly FieldDescription[], keyField: string): FieldDescription =>
    ({ ...plain(name, 'records'), fields, keyField });

const kind = (
    code: string,
    fields: readonly FieldDescription[],
    places: readonly Place[],
    placeOfChildren: Place | null = null,
    startingValues: StoredObject = {},
    startingChildren: readonly string[] = [],
    submenuField: string | null = null
): KindDescription => ({ code, label: code, fields, places, placeOfChildren, startingValues, startingChildren, submenuField });

const submenu = (
    code: string,
    places: readonly Place[],
    maxDepth: number | null = null,
    requiredFields: readonly string[] = [],
    placeOfChildren: Place | null = null,
    startingParts: readonly StartingPart[] = []
): SubmenuDescription => ({ code, label: code, places, maxDepth, requiredFields, placeOfChildren, startingParts });

const starting = (
    kindCode: string,
    values: StoredObject,
    parts: readonly StartingPart[] = [],
    ofItemCategory = false
): StartingPart => ({ kind: kindCode, values, parts, ofItemCategory });

const onlyIn = (place: Place, field: FieldDescription): FieldDescription =>
    ({ ...field, shownWhen: [{ places: [place], field: null, values: [] }] });

const referenceKind = (code: string, fields: readonly FieldDescription[] = []): ReferenceDescription =>
    ({ code, label: code, fields });

const EVERYWHERE: readonly Place[] = ['top', 'dropdown', 'panel', 'column', 'block'];

/** The kinds of part, the shapes of submenu and the kinds of reference a shop with the engine's own kinds answers. */
export function editorDescriptions(): Descriptions {
    return {
        parts: [
            kind(
                'item',
                [
                    titles('t', 'link'),
                    reference('link', ['cat', 'cms', 'url', 'none'], true),
                    choice('sub', ['none', 'drop', 'mega', 'tabs']),
                    choice('w', ['full']),
                    text('badge', 40),
                    flag('hl'),
                    rule('cond'),
                    screens('hide'),
                    reference('src', ['cat', 'root']),
                ],
                ['top', 'dropdown'],
                null,
                { link: { k: 'none' }, sub: 'none' },
                [],
                'sub'
            ),
            kind('col', [wholeNumber('w', 1, 12, true), widths('bw'), screens('hide')], ['panel'], 'column', { w: 12 }),
            kind('link', [titles('t', 'link'), reference('link', ['cat', 'cms', 'url'], true), text('badge', 40)], ['block']),
            kind(
                'cats',
                [
                    onlyIn('column', titles('t')),
                    reference('root', ['cat', 'root', 'tab'], true),
                    flag('rest'),
                    wholeNumber('depth', 1, 3),
                    choice('sort', ['pos', 'name']),
                    flag('hideEmpty'),
                    flag('viewAll'),
                    choice('show', ['links', 'tiles']),
                    flag('count'),
                    wholeNumber('max', 0, 100),
                    records('ov', [reference('cat', ['cat'], true), titles('t'), flag('hide'), text('badge', 40)], 'cat'),
                    rule('cond'),
                    screens('hide'),
                ],
                ['top', 'dropdown', 'column'],
                null,
                { root: { k: 'root' }, t: { '*': 'Categories' }, hideEmpty: true }
            ),
            kind('links', [titles('t'), rule('cond'), screens('hide')], ['column'], 'block', { t: { '*': 'Links' } }),
            kind(
                'products',
                [
                    titles('t'),
                    choice('src', ['new', 'best'], true),
                    reference('cat', ['cat', 'root', 'tab'], true),
                    wholeNumber('n', 1, 4, true),
                ],
                ['column'],
                null,
                { t: { '*': 'Best sellers' }, src: 'best', cat: { k: 'root' }, n: 2 }
            ),
        ],
        submenus: [
            submenu('none', EVERYWHERE),
            submenu('drop', EVERYWHERE, 3, [], 'dropdown', [starting('cats', { hideEmpty: true }, [], true)]),
            submenu('mega', ['top'], null, [], 'panel', [
                starting('col', { w: 3 }, [
                    starting('cats', { t: { '*': 'Categories' }, hideEmpty: true, viewAll: true }, [], true),
                ]),
                starting('col', { w: 9 }),
            ]),
            submenu('tabs', ['top'], null, ['src'], 'panel', [
                starting('col', { w: 12 }, [starting('products', { src: 'new', cat: { k: 'tab' }, n: 4 })]),
            ]),
        ],
        references: [
            referenceKind('cat', [wholeNumber('id', 2, null, true)]),
            referenceKind('cms', [text('id', null, true)]),
            referenceKind('url', [text('u', 255, true)]),
            referenceKind('none'),
            referenceKind('root'),
            referenceKind('tab'),
        ],
    };
}

/** The stored document of a draft whose bar holds `kids`. */
export const storedTree = (kids: readonly StoredValue[]): StoredObject => ({ v: 1, kids });

/** The tree a stored document reads as; it throws rather than let a test run on half a tree. */
export function treeOf(document: unknown): Tree {
    const parsed = parseTree(document);
    if (!parsed.ok) {
        throw new Error(`The fixture is no tree: ${parsed.fault.code} at ${parsed.fault.path}`);
    }

    return parsed.tree;
}
