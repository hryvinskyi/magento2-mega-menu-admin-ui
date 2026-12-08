/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What every kind of the shop says about itself, read out of the page's document into the nesting the editor's model
 * works with.
 *
 * The document carries a description flat, because a description nests without end and no checked shape can say "and
 * so on": the fields of a kind are one list, each row naming in `in` the record it stands inside (empty for a field
 * of the kind itself, `img` for a field of the record `img`, `img.inner` for a field of that record's record), and
 * the values a field offers are a list of their own, each naming its field by the same `in` and its name, in the
 * order the field offers them. This file puts the two back together.
 *
 * A screen is older than the shop it draws, so three things are read as far as they go rather than refused:
 *
 * - a field whose type this screen cannot draw is left out, and so is everything inside it, so a part of that kind
 *   still opens and keeps every field it arrived with;
 * - a glyph or a section the document does not carry is read as none, so a shop whose engine is older than this
 *   screen draws its parts without glyphs and its fields in one unnamed section;
 * - a place this screen does not know is left out of the places a kind stands in, which can only ever make the
 *   screen offer less than the engine allows;
 * - the kinds of reference a field takes are the engine's own names and are carried whole, since a field the screen
 *   can draw it can draw whatever its references are called.
 *
 * Everything else is read strictly: a description the screen cannot trust stops the read with the place of it, and
 * the screen says the menu could not be loaded rather than draw a form from half a description.
 */
import {
    at,
    bool,
    ContractError,
    filledText,
    items,
    nullable,
    record,
    text,
    wholeNumber,
    type Fields,
} from '@hryvinskyi/admin-ui';
import {
    isFieldType,
    isPlace,
    type Descriptions,
    type FieldChoice,
    type FieldDescription,
    type KindDescription,
    type Place,
    type ReferenceDescription,
    type SubmenuDescription,
} from '../domain/kind-descriptions.ts';
import { readStored, type StoredObject, type StoredValue } from '../domain/stored-values.ts';

/** Where a field of the kind itself stands: inside no record. */
const OWN = '';

/**
 * A text the document may not carry at all, as the empty one it then means.
 *
 * An engine older than this screen says nothing of the glyph a kind is drawn with, nor of the sections a kind puts
 * its fields in. Both read as the empty text, which is a kind with no glyph of its own and one unnamed section, so
 * such a shop is still edited rather than refused.
 */
const told = (value: unknown, path: string): string => (value === undefined ? '' : text(value, path));

/** One field of a kind, with the record it stands inside and without the fields and values that stand under it. */
interface FieldRow {
    readonly inside: string;
    readonly field: Omit<FieldDescription, 'fields' | 'choices'>;
}

/** One value a field offers, with the field it belongs to. */
interface ChoiceRow {
    readonly inside: string;
    readonly field: string;
    readonly choice: FieldChoice;
}

/** The record the fields of the record `field` stand inside. */
const under = (inside: string, field: string): string => (inside === OWN ? field : `${inside}.${field}`);

/** One row of the fields table; null for a field whose type this screen cannot draw. */
function fieldRow(value: unknown, path: string): FieldRow | null {
    const fields = record(value, path);
    const type = filledText(fields['type'], at(path, 'type'));
    if (!isFieldType(type)) {
        return null;
    }

    return {
        inside: text(fields['in'], at(path, 'in')),
        field: {
            name: filledText(fields['name'], at(path, 'name')),
            label: text(fields['label'], at(path, 'label')),
            group: told(fields['group'], at(path, 'group')),
            type,
            required: bool(fields['required'], at(path, 'required')),
            maxLength: nullable(fields['maxLength'], at(path, 'maxLength'), wholeNumber),
            minimum: nullable(fields['minimum'], at(path, 'minimum'), wholeNumber),
            maximum: nullable(fields['maximum'], at(path, 'maximum'), wholeNumber),
            keyField: nullable(fields['keyField'], at(path, 'keyField'), filledText),
            referenceKinds: items(fields['accepts'], at(path, 'accepts'), filledText),
        },
    };
}

const fieldRows = (value: unknown, path: string): readonly FieldRow[] =>
    items(value, path, fieldRow).filter((row): row is FieldRow => row !== null);

function choiceRow(value: unknown, path: string): ChoiceRow {
    const fields = record(value, path);

    return {
        inside: text(fields['in'], at(path, 'in')),
        field: filledText(fields['field'], at(path, 'field')),
        choice: {
            value: text(fields['value'], at(path, 'value')),
            label: text(fields['label'], at(path, 'label')),
        },
    };
}

const choiceRows = (value: unknown, path: string): readonly ChoiceRow[] => items(value, path, choiceRow);

/** The fields standing inside one record, each with the values it offers and the fields of its own record. */
function fieldsInside(
    rows: readonly FieldRow[],
    choices: readonly ChoiceRow[],
    inside: string
): readonly FieldDescription[] {
    return rows
        .filter((row) => row.inside === inside)
        .map((row) => ({
            ...row.field,
            choices: choices
                .filter((offer) => offer.inside === inside && offer.field === row.field.name)
                .map((offer) => offer.choice),
            fields: fieldsInside(rows, choices, under(inside, row.field.name)),
        }));
}

/** The fields of a kind, read from its two tables. */
const describedFields = (fields: Fields, path: string): readonly FieldDescription[] => fieldsInside(
    fieldRows(fields['fields'], at(path, 'fields')),
    choiceRows(fields['choices'], at(path, 'choices')),
    OWN
);

/** The places of this document that this screen knows. */
const places = (value: unknown, path: string): readonly Place[] =>
    items(value, path, filledText).filter((place): place is Place => isPlace(place));

/** The place the parts inside a kind stand in; null when none stands inside it, or the place is one this screen does not know. */
function placeOfChildren(value: unknown, path: string): Place | null {
    const place = nullable(value, path, filledText);

    return place !== null && isPlace(place) ? place : null;
}

/**
 * The values a new part of a kind starts with, as the stored fields they are.
 *
 * A map with no members arrives as a list with none, which is how the server's encoder writes it.
 */
function startingValues(value: unknown, path: string): StoredObject {
    if (Array.isArray(value) && value.length === 0) {
        return {};
    }
    const read: Record<string, StoredValue> = {};
    for (const [name, member] of Object.entries(record(value, path))) {
        const one = readStored(member, at(path, name));
        if (!one.ok) {
            throw new ContractError(one.path, 'a value a part can hold');
        }
        read[name] = one.value;
    }

    return read;
}

function partKind(value: unknown, path: string): KindDescription {
    const fields = record(value, path);

    return {
        code: filledText(fields['code'], at(path, 'code')),
        label: text(fields['label'], at(path, 'label')),
        icon: told(fields['icon'], at(path, 'icon')),
        fields: describedFields(fields, path),
        places: places(fields['places'], at(path, 'places')),
        placeOfChildren: placeOfChildren(fields['placeOfChildren'], at(path, 'placeOfChildren')),
        submenuField: nullable(fields['submenuField'], at(path, 'submenuField'), filledText),
        startingValues: startingValues(fields['startingValues'], at(path, 'startingValues')),
        startingChildren: items(fields['startingChildren'], at(path, 'startingChildren'), filledText),
    };
}

function submenuShape(value: unknown, path: string): SubmenuDescription {
    const fields = record(value, path);

    return {
        code: filledText(fields['code'], at(path, 'code')),
        label: text(fields['label'], at(path, 'label')),
        places: places(fields['places'], at(path, 'places')),
        maxDepth: nullable(fields['maxDepth'], at(path, 'maxDepth'), wholeNumber),
        requiredFields: items(fields['requiredFields'], at(path, 'requiredFields'), filledText),
        placeOfChildren: placeOfChildren(fields['placeOfChildren'], at(path, 'placeOfChildren')),
        startingChildren: items(fields['startingChildren'], at(path, 'startingChildren'), filledText),
    };
}

function referenceKind(value: unknown, path: string): ReferenceDescription {
    const fields = record(value, path);

    return {
        code: filledText(fields['code'], at(path, 'code')),
        label: text(fields['label'], at(path, 'label')),
        fields: describedFields(fields, path),
    };
}

/** What every kind of part, shape of submenu and kind of reference of the shop says about itself. */
export function parseDescriptions(value: unknown, path: string): Descriptions {
    const fields = record(value, path);

    return {
        parts: items(fields['partKinds'], at(path, 'partKinds'), partKind),
        submenus: items(fields['submenuShapes'], at(path, 'submenuShapes'), submenuShape),
        references: items(fields['referenceKinds'], at(path, 'referenceKinds'), referenceKind),
    };
}
