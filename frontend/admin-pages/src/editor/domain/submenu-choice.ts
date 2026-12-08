/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What may open under an item where it stands, and what a shape of submenu needs from the item before it can open:
 * the choices the form offers, and the fields it draws, read from the kinds' descriptions.
 *
 * A shape another module brings is offered, and asked for the fields it requires, without a line here naming it: the
 * places a shape opens from and the fields it requires are its own description's.
 */
import { opensIn, placeUnder } from './containment.ts';
import { isComplete } from './field-values.ts';
import {
    fieldOf,
    submenuShape,
    type Descriptions,
    type FieldChoice,
    type FieldDescription,
    type KindDescription,
    type Place,
} from './kind-descriptions.ts';
import { textOf, type StoredObject } from './stored-values.ts';
import { locate, type Part } from './tree.ts';

/** Where an item stands: the place of what holds it, and how many parts stand above it. */
export interface Standing {
    readonly place: Place;
    readonly depth: number;
}

/** Where the part with this identifier stands; null when the tree has no such part or its holder holds nothing. */
export function standingOf(descriptions: Descriptions, parts: readonly Part[], partId: string): Standing | null {
    const located = locate(parts, partId);
    if (located === null) {
        return null;
    }
    const under = placeUnder(descriptions, parts, located.parentId);

    return under.ok ? { place: under.place, depth: under.depth } : null;
}

/** The shape of submenu an item holds: its own field, else what a new item of its kind starts with; null when neither says. */
export function heldShape(kind: KindDescription, values: StoredObject): string | null {
    const field = kind.submenuField;

    return field === null ? null : textOf(values, field) ?? textOf(kind.startingValues, field);
}

/**
 * The shapes of submenu the field offers that open where the item stands, in the field's order. The shape the item
 * holds is always offered, so the form never shows a value it cannot name; where the item stands is unknown, every
 * shape is, and the model refuses the one that does not open there.
 */
export function offeredShapes(
    descriptions: Descriptions,
    field: FieldDescription,
    standing: Standing | null,
    held: string | null
): readonly FieldChoice[] {
    return field.choices.filter((choice) => {
        if (choice.value === held || standing === null) {
            return true;
        }
        const shape = submenuShape(descriptions, choice.value);

        return shape !== null && opensIn(shape, standing.place, standing.depth);
    });
}

/** The fields a shape of submenu needs that the item does not hold whole yet. */
export function missingFields(
    descriptions: Descriptions,
    kind: KindDescription,
    values: StoredObject,
    shape: string
): readonly FieldDescription[] {
    const needed = submenuShape(descriptions, shape)?.requiredFields ?? [];
    const missing: FieldDescription[] = [];
    for (const name of needed) {
        const field = fieldOf(kind, name);
        if (field !== null && !isComplete(descriptions, { ...field, required: true }, values[name])) {
            missing.push(field);
        }
    }

    return missing;
}

/**
 * The fields of a part to draw: all of them, bar the ones only another shape of submenu requires — those are drawn
 * while the shape that requires them is the one the part holds or is being given, or once the part holds a value. A
 * part whose kind opens nothing has no shape, so every field of it is drawn, whatever its name.
 */
export function visibleFields(
    descriptions: Descriptions,
    kind: KindDescription,
    values: StoredObject,
    shape: string | null
): readonly FieldDescription[] {
    if (kind.submenuField === null) {
        return kind.fields;
    }
    const ofShapes = new Set(descriptions.submenus.flatMap((one) => one.requiredFields));
    const ofThis = new Set(shape === null ? [] : submenuShape(descriptions, shape)?.requiredFields ?? []);

    return kind.fields.filter((field) => !ofShapes.has(field.name) || ofThis.has(field.name) || values[field.name] !== undefined);
}
