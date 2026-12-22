/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The own design of the engine's kinds, as the page's document carries it: each kind's design fields written nested
 * the way the engine describes them and flattened the way the server prints them — one row per field, in the order
 * of a walk down the list, each value offered and each condition naming its field by its place in that list.
 */
import type { Descriptions } from '../editor/domain/kind-descriptions.ts';
import { parseDescriptions } from '../editor/adapters/described-kinds.ts';
import {
    describedCategoryGroup,
    describedField,
    describedItem,
    describedKind,
    describedLinks,
    describedReferences,
    describedSubmenus,
} from './editor-document-fixtures.ts';

type Json = Record<string, unknown>;

interface Condition {
    readonly places?: readonly string[];
    readonly field?: string;
    readonly values?: readonly string[];
}

interface Spec {
    readonly name: string;
    readonly label: string;
    readonly type: string;
    readonly group?: string;
    readonly required?: boolean;
    readonly choices?: readonly (readonly [string, string])[];
    readonly when?: readonly Condition[];
    readonly fields?: readonly Spec[];
}

/** The flat tables of a document for these fields, in the order the server prints them. */
function tables(specs: readonly Spec[]): { designFields: Json[]; designChoices: Json[]; designShownWhen: Json[] } {
    const designFields: Json[] = [];
    const designChoices: Json[] = [];
    const designShownWhen: Json[] = [];
    const walk = (list: readonly Spec[], inside: string): void => {
        for (const spec of list) {
            const at = designFields.length;
            designFields.push({
                in: inside,
                name: spec.name,
                label: spec.label,
                group: spec.group ?? '',
                type: spec.type,
                required: spec.required ?? false,
                maxLength: null,
                minimum: null,
                maximum: null,
                keyField: null,
                accepts: [],
            });
            for (const [value, label] of spec.choices ?? []) {
                designChoices.push({ at, in: inside, field: spec.name, value, label });
            }
            for (const condition of spec.when ?? []) {
                designShownWhen.push({
                    at,
                    places: condition.places ?? [],
                    field: condition.field ?? null,
                    values: condition.values ?? [],
                });
            }
            walk(spec.fields ?? [], inside === '' ? spec.name : `${inside}.${spec.name}`);
        }
    };
    walk(specs, '');

    return { designFields, designChoices, designShownWhen };
}

const pixels = (values: readonly number[]): readonly (readonly [string, string])[] =>
    values.map((value) => [String(value), `${value} px`]);

const SIZES = pixels([12, 13, 14, 15, 16, 18, 20]);
const SPACING = pixels([0, 4, 8, 12, 16, 24, 32]);
const WEIGHTS: readonly (readonly [string, string])[] = [['400', 'Regular'], ['600', 'Semibold'], ['700', 'Bold']];
const LETTERS: readonly (readonly [string, string])[] = [['caps', 'Capitals'], ['typed', 'As typed']];
const ICONS: readonly (readonly [string, string])[] = [['local_offer', 'local offer'], ['sell', 'sell'], ['star', 'star']];
const ICON_SETS: readonly (readonly [string, string])[] = [['shapes', 'Shapes'], ['lines', 'Line icons']];

const colour = (name: string, label: string, group = ''): Spec => ({ name, label, type: 'colour', group });
const choice = (name: string, label: string, choices: readonly (readonly [string, string])[], group = ''): Spec =>
    ({ name, label, type: 'choice', group, choices });
const corners = (round: number, group: string): Spec =>
    choice('r', 'Corners', [['6', 'Soft'], [String(round), 'Round']], group);

const COLOURS = 'Colours';
const TYPOGRAPHY = 'Typography';
const SHAPE = 'Spacing and shape';

/** The design of an item of the bar or of a dropdown: colours, typography, spacing, what it shows beside its title, and its panel. */
const itemDesign = (): readonly Spec[] => [
    colour('c', 'Its own colour', COLOURS),
    colour('ch', 'On hover', COLOURS),
    colour('bg', 'Background', COLOURS),
    colour('bgh', 'Background on hover', COLOURS),
    choice('fs', 'Size', SIZES, TYPOGRAPHY),
    choice('fw', 'Weight', WEIGHTS, TYPOGRAPHY),
    choice('tt', 'Letters', LETTERS, TYPOGRAPHY),
    choice('px', 'Padding at the sides', SPACING, SHAPE),
    corners(999, SHAPE),
    {
        name: 'ic',
        label: 'Beside the title',
        type: 'record',
        group: 'Icon or picture',
        fields: [
            { name: 'k', label: 'Beside the title', type: 'choice', required: true, choices: [['icon', 'An icon'], ['img', 'A picture']] },
            { name: 'v', label: 'Icon', type: 'icon', required: true, choices: ICONS, when: [{ field: 'k', values: ['icon'] }] },
            { name: 'set', label: 'Icon set', type: 'choice', choices: ICON_SETS, when: [{ field: 'k', values: ['icon'] }] },
            { name: 'v', label: 'Picture, from the media gallery', type: 'picture', required: true, when: [{ field: 'k', values: ['img'] }] },
            { name: 'pos', label: 'Where', type: 'choice', choices: [['before', 'Before the title'], ['above', 'Above it']] },
        ],
    },
    {
        name: 'panel',
        label: 'Its panel',
        type: 'record',
        group: 'Its panel',
        when: [{ places: ['top'] }, { field: 'sub', values: ['mega', 'tabs'] }],
        fields: [
            colour('bg', 'Background'),
            choice('px', 'Padding at the sides', SPACING),
            choice('gap', 'Between the columns', SPACING),
        ],
    },
];

/** The design of a column. */
const columnDesign = (): readonly Spec[] => [
    colour('bg', 'Background', COLOURS),
    choice('px', 'Padding, on every side', SPACING, SHAPE),
    choice('gap', 'Between its blocks', SPACING, SHAPE),
    corners(16, SHAPE),
    { name: 'line', label: 'A line before it', type: 'flag', group: SHAPE },
];

/** The design of a block with a heading and links. */
const blockDesign = (): readonly Spec[] => [
    {
        name: 'h',
        label: 'Heading',
        type: 'record',
        group: 'Heading',
        fields: [colour('c', 'Colour'), choice('fs', 'Size', SIZES), choice('fw', 'Weight', WEIGHTS), choice('tt', 'Letters', LETTERS)],
    },
    {
        name: 'l',
        label: 'Links',
        type: 'record',
        group: 'Links',
        fields: [colour('c', 'Colour'), colour('ch', 'On hover'), choice('fs', 'Size', SIZES)],
    },
    colour('bg', 'Background', 'Box'),
    choice('px', 'Padding, on every side', SPACING, 'Box'),
    corners(16, 'Box'),
    { name: 'line', label: 'A line above it', type: 'flag', group: 'Box' },
];

/** The design of a block that takes its colours from what it shows: its corners alone. */
const cornersOnly = (): readonly Spec[] => [corners(16, 'Box')];

/** The kinds of the shop as its document carries them, with the design of the item, the column and the links block. */
export function designedKinds(): Json[] {
    const column = describedKind({
        code: 'col',
        label: 'A column',
        places: ['panel'],
        placeOfChildren: 'column',
        ...tables(columnDesign()),
    });
    const banner = describedKind({
        code: 'banner',
        label: 'A banner',
        places: ['column'],
        ...tables(cornersOnly()),
    });

    const item = describedItem();
    const highlight = describedField({ name: 'hl', label: 'Highlight', type: 'flag' });
    const itemFields = Array.isArray(item['fields']) ? item['fields'] : [];

    return [
        { ...item, fields: [...itemFields, highlight], ...tables(itemDesign()) },
        { ...describedCategoryGroup(), ...tables(blockDesign()) },
        { ...describedLinks(), ...tables(blockDesign()) },
        column,
        banner,
    ];
}

/** What those kinds describe, read as the screen reads them. */
export function designedDescriptions(): Descriptions {
    return parseDescriptions(
        { partKinds: designedKinds(), submenuShapes: describedSubmenus(), referenceKinds: describedReferences() },
        '$'
    );
}
