/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The form of one part: a control for each field its kind describes, in the order the kind gives them, in the sections
 * the kind puts them in.
 *
 * Every change is handed to the model one field at a time; the form keeps what is being typed and nothing derived
 * from the tree. Choosing what opens under an item is one such change, and the model makes the part the new shape
 * needs. A shape that needs a field the item does not hold yet — tabs need the category they come from — is not
 * handed over when it is chosen: the form asks for the field first, writes it once it is whole, and only then makes
 * the change, so the draft never holds an item the engine would refuse.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { usePage } from '@hryvinskyi/admin-ui';
import {
    fieldOf,
    submenuShape,
    type Descriptions,
    type FieldDescription,
    type KindDescription,
} from '../domain/kind-descriptions.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import {
    heldShape,
    missingFields,
    offeredShapes,
    standingOf,
    visibleFields,
} from '../domain/submenu-choice.ts';
import type { FieldChange } from '../domain/tree-moves.ts';
import type { Part } from '../domain/tree.ts';
import { FieldControl } from './PartFormControls.tsx';
import { sectionsOf, type FormSection } from './PartFormSections.ts';
import { SubmenuField } from './PartFormSubmenu.tsx';

export interface PartFormProps {
    readonly part: Part;
    readonly kind: KindDescription;
    readonly descriptions: Descriptions;
    /** The bar the part stands in; without it where the part stands is unknown and every shape of submenu is offered. */
    readonly parts: readonly Part[] | undefined;
    /** Sets one field of a part; null when the admin may not change the menu. */
    readonly onField: ((change: FieldChange) => void) | null;
}

interface SectionProps {
    readonly id: string;
    readonly section: FormSection;
    readonly children: ComponentChildren;
}

/** A run of fields under its heading; a section with no heading is only the fields, one under another. */
function Section({ id, section, children }: SectionProps): JSX.Element {
    if (section.heading === '') {
        return <div class="mega-menu-form__section">{children}</div>;
    }

    return (
        <div class="mega-menu-form__section" role="group" aria-labelledby={id}>
            <h4 class="mega-menu-form__heading" id={id}>{section.heading}</h4>
            {children}
        </div>
    );
}

export function PartForm({ part, kind, descriptions, parts, onField }: PartFormProps): JSX.Element {
    const { translator } = usePage();
    const [pending, setPending] = useState<string | null>(null);
    const held = heldShape(kind, part.values);
    const shown = pending ?? held;
    const submenuName = kind.submenuField;
    const submenuField = submenuName === null ? null : fieldOf(kind, submenuName);
    const standing = parts === undefined ? null : standingOf(descriptions, parts, part.id);
    const missing = pending === null ? [] : missingFields(descriptions, kind, part.values, pending);
    const readOnly = onField === null;
    const set = (field: string, value: StoredValue): void => onField?.({ partId: part.id, field, value });

    useEffect(() => {
        if (pending !== null && submenuName !== null && missing.length === 0) {
            setPending(null);
            set(submenuName, pending);
        }
    }, [pending, missing.length]);

    const choose = (shape: string): void => {
        if (shape === held) {
            setPending(null);
        } else if (submenuName !== null && missingFields(descriptions, kind, part.values, shape).length === 0) {
            setPending(null);
            set(submenuName, shape);
        } else {
            setPending(shape);
        }
    };
    const draw = (field: FieldDescription): JSX.Element => (field.name === submenuName && submenuField !== null ? (
        <SubmenuField
            key={field.name}
            id={`mega-menu-part-${part.id}-${field.name}`}
            field={field}
            offered={offeredShapes(descriptions, submenuField, standing, held)}
            shown={shown}
            readOnly={readOnly}
            onChoose={choose}
        />
    ) : (
        <FieldControl
            key={field.name}
            id={`mega-menu-part-${part.id}-${field.name}`}
            field={field}
            value={part.values[field.name]}
            descriptions={descriptions}
            readOnly={readOnly}
            needed={missing.some((one) => one.name === field.name)}
            onChange={(value) => set(field.name, value)}
        />
    ));

    return (
        <div class="mega-menu-editor__fields">
            {pending === null ? null : (
                <p class="hui-field__help">
                    {translator.t('editor.form.pending', submenuShape(descriptions, pending)?.label ?? pending)}
                </p>
            )}
            {sectionsOf(visibleFields(descriptions, kind, part.values, shown)).map((section, at) => (
                <Section key={at} id={`mega-menu-part-${part.id}-section-${at}`} section={section}>
                    {section.fields.map(draw)}
                </Section>
            ))}
        </div>
    );
}
