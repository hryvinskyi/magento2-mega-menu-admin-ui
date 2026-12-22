/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What every kind of part, every shape of submenu and every kind of reference says about itself, as the editor reads
 * it: the fields a part has, the places it may stand in, what it starts out with, and what opens under it.
 *
 * Nothing here is written by the screen. The server answers each description from the kind itself, so a kind another
 * module brings is edited without a line of this island changing, and a kind that describes itself as nothing is in
 * none of these lists: a part of it keeps every field it arrived with and no form is drawn for it.
 *
 * The two closed sets — where a part may stand, and what a field holds — are published here because they are what a
 * screen must be able to draw. A value outside them is a part of the engine newer than this screen, and what reads
 * the server's answer leaves that field out of the description rather than guess at it.
 */
import type { StoredObject } from './stored-values.ts';

/** Where in a menu's tree a part stands. */
export type Place = 'top' | 'dropdown' | 'panel' | 'column' | 'block';

export const PLACES: readonly Place[] = Object.freeze(['top', 'dropdown', 'panel', 'column', 'block']);

export const isPlace = (value: string): value is Place => PLACES.some((place) => place === value);

/** What one field of a part holds. */
export type FieldType =
    | 'text'
    | 'flag'
    | 'number'
    | 'choice'
    | 'titles'
    | 'reference'
    | 'rule'
    | 'screens'
    | 'widths'
    | 'record'
    | 'records'
    | 'colour'
    | 'icon'
    | 'picture'
    | 'shownPicture';

export const FIELD_TYPES: readonly FieldType[] = Object.freeze([
    'text',
    'flag',
    'number',
    'choice',
    'titles',
    'reference',
    'rule',
    'screens',
    'widths',
    'record',
    'records',
    'colour',
    'icon',
    'picture',
    'shownPicture',
]);

export const isFieldType = (value: string): value is FieldType => FIELD_TYPES.some((type) => type === value);

/** One of the values a field offers, with the wording an admin reads it under. */
export interface FieldChoice {
    readonly value: string;
    readonly label: string;
}

/**
 * When a field is drawn, as a part's kind says it: where the part stands, and what a field beside it holds. Entries
 * that name the same field all hold together. A condition with no `field` is on the place alone; one with a `field`
 * holds while that field, beside this one, holds one of `values`.
 */
export interface FieldCondition {
    /** The places the part stands in for the field to show; empty for every place. */
    readonly places: readonly Place[];
    /** The field beside this one that must hold one of `values`; null for a condition on the place alone. */
    readonly field: string | null;
    readonly values: readonly string[];
}

/**
 * One field of a part, as the kind that owns it describes it. The limits belong to the types that have them: every
 * other type answers null for a limit and an empty list for a list.
 */
export interface FieldDescription {
    readonly name: string;
    readonly label: string;
    readonly type: FieldType;
    /**
     * The wording of the section of the part's form this field stands in; empty for the section with no heading.
     * Absent from the description of an engine older than this screen, which says nothing of sections at all.
     */
    readonly group?: string;
    /** When the field is drawn; absent for a field that always is. */
    readonly shownWhen?: readonly FieldCondition[];
    readonly required: boolean;
    readonly maxLength: number | null;
    readonly minimum: number | null;
    readonly maximum: number | null;
    readonly choices: readonly FieldChoice[];
    readonly referenceKinds: readonly string[];
    readonly fields: readonly FieldDescription[];
    readonly keyField: string | null;
    /**
     * Of a title: the reference field of its kind whose thing a part left untitled shows. Absent for a field nothing
     * stands in for.
     */
    readonly fallbackField?: string;
    readonly help?: string;
}

/** What one kind of part says about itself. */
export interface KindDescription {
    readonly code: string;
    readonly label: string;
    /**
     * The name of the glyph a part of this kind is drawn with; empty for a kind with none of its own. Absent from
     * the description of an engine older than this screen, which names no glyph at all.
     */
    readonly icon?: string;
    readonly fields: readonly FieldDescription[];
    /**
     * The fields of the part's own design, which every part of the kind may carry under `ds`; absent from a
     * description that says nothing of one, which is a kind with none.
     */
    readonly designFields?: readonly FieldDescription[];
    /** The places a part of this kind may stand in. */
    readonly places: readonly Place[];
    /** The place the parts inside it stand in; null when it holds none, or when the submenu field below decides. */
    readonly placeOfChildren: Place | null;
    /** The field whose value names what opens under the part; null when no field does. */
    readonly submenuField: string | null;
    readonly startingValues: StoredObject;
    /** The codes of the kinds a new part of this kind starts out holding. */
    readonly startingChildren: readonly string[];
}

/** One part an item starts out holding when it is given a submenu, with the parts inside it. */
export interface StartingPart {
    readonly kind: string;
    /** Every field it starts with; the starting values of its kind are not added. */
    readonly values: StoredObject;
    readonly parts: readonly StartingPart[];
    /**
     * It is about the subcategories of the category the item leads to: it takes that category for the reference its
     * kind requires, and is not created where there are none.
     */
    readonly ofItemCategory: boolean;
}

/** What one shape of submenu says about itself. */
export interface SubmenuDescription {
    readonly code: string;
    readonly label: string;
    /** The places an item standing there may open this shape from. */
    readonly places: readonly Place[];
    /** It opens while fewer than this many parts stand above the item; null when no depth closes it. */
    readonly maxDepth: number | null;
    /** The fields the item needs besides its own required ones. */
    readonly requiredFields: readonly string[];
    readonly placeOfChildren: Place | null;
    /** What an item given this shape starts out holding. */
    readonly startingParts: readonly StartingPart[];
}

/** What one kind of reference says about itself; its fields stand beside the one naming its kind. */
export interface ReferenceDescription {
    readonly code: string;
    readonly label: string;
    readonly fields: readonly FieldDescription[];
}

/** Everything the kinds of a shop say about themselves. */
export interface Descriptions {
    readonly parts: readonly KindDescription[];
    readonly submenus: readonly SubmenuDescription[];
    readonly references: readonly ReferenceDescription[];
}

/** What the kind named `code` says about itself; null for a kind that describes itself as nothing. */
export const partKind = (descriptions: Pick<Descriptions, 'parts'>, code: string): KindDescription | null =>
    descriptions.parts.find((kind) => kind.code === code) ?? null;

/** What the shape of submenu named `code` says about itself; null for one that describes itself as nothing. */
export const submenuShape = (descriptions: Descriptions, code: string): SubmenuDescription | null =>
    descriptions.submenus.find((submenu) => submenu.code === code) ?? null;

/** What the kind of reference named `code` says about itself; null for one that describes itself as nothing. */
export const referenceKind = (descriptions: Descriptions, code: string): ReferenceDescription | null =>
    descriptions.references.find((reference) => reference.code === code) ?? null;

/**
 * The glyph a part of this kind is drawn with, empty where it has none: a kind that names none, and a kind an
 * engine older than this screen described, which named no glyph for any kind.
 */
export const glyphOf = (kind: KindDescription): string => kind.icon ?? '';

/**
 * The section of a part's form this field stands in, empty for the section a screen prints with no heading: a
 * field that names none, a field inside a record, and every field of an engine older than this screen, which put
 * the fields of a kind in no sections at all.
 */
export const groupOf = (field: FieldDescription): string => field.group ?? '';

/** The field of this kind named `name`; null for a field the kind does not describe. */
export const fieldOf = (kind: KindDescription, name: string): FieldDescription | null =>
    kind.fields.find((field) => field.name === name) ?? null;

/** Prefer the heading over other translated fields. Custom kinds may name their title differently. */
export const titleFieldOf = (kind: KindDescription): FieldDescription | null =>
    kind.fields.find((field) => field.name === 't' && field.type === 'titles')
    ?? kind.fields.find((field) => field.type === 'titles')
    ?? null;

/** The fields of a kind's own design; none for a kind that describes none. */
export const designFieldsOf = (kind: KindDescription): readonly FieldDescription[] => kind.designFields ?? [];
