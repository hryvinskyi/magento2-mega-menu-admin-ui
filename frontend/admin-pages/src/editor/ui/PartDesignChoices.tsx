/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The controls of the fields of a part's own design that are one choice among the values the field offers: a select
 * for a long list of sizes or spacings, a segmented control for a short one, and the three corners.
 *
 * The first choice of each is the menu's own, which stands for no value: choosing it takes the key out of the design.
 * A choice offered in digits is stored as the number.
 */
import type { JSX } from 'preact';
import { FieldRow, SegmentedControl, SelectInput, usePage, type SegmentOption, type SelectOption } from '@hryvinskyi/admin-ui';
import { choiceText, cornerOf, cornerValue, inheritedPixels, storedChoice, type Corner } from '../domain/design-fields.ts';
import type { FieldDescription } from '../domain/kind-descriptions.ts';
import { valueAt } from '../domain/own-design.ts';
import type { DesignFormContext } from './part-design-context.ts';

export interface DesignControlProps {
    readonly form: DesignFormContext;
    readonly field: FieldDescription;
    /** Where the field's value stands in the design: its name, or its record's name and its own. */
    readonly path: string;
}

/** The most values a field may offer to be drawn as a row of buttons rather than a list. */
const SEGMENTED_LIMIT = 4;

/** The identifier of a control of the form. */
export const idOf = (form: DesignFormContext, path: string): string => `${form.id}-${path.replaceAll('.', '-')}`;

/** The phrase of each of the corners. */
const CORNER_WORDS = Object.freeze({
    square: 'editor.partDesign.square',
    soft: 'editor.partDesign.soft',
    round: 'editor.partDesign.round',
} satisfies Record<Corner, string>);

const CORNERS: readonly Corner[] = ['square', 'soft', 'round'];

/** A field that offers a few values, drawn as a row of buttons whose first stands for the menu's own. */
function SegmentedChoice({ form, field, path }: DesignControlProps): JSX.Element {
    const { t } = usePage().translator;
    const options: readonly SegmentOption[] = [
        { value: '', label: t('editor.partDesign.menus') },
        ...field.choices.map((choice) => ({ value: choice.value, label: choice.label })),
    ];

    return (
        <FieldRow controlId={idOf(form, path)} label={field.label} labelFor={false}>
            <SegmentedControl
                label={field.label}
                value={choiceText(valueAt(form.design, path))}
                options={options}
                disabled={form.set === null}
                onChange={(text): void => form.set?.(path, text === '' ? undefined : storedChoice(text))}
            />
        </FieldRow>
    );
}

/** A field that offers many values, drawn as a list whose first stands for the menu's own, with what that is. */
function ListedChoice({ form, field, path }: DesignControlProps): JSX.Element {
    const { t } = usePage().translator;
    const held = choiceText(valueAt(form.design, path));
    const pixels = field.choices.every((choice) => typeof storedChoice(choice.value) === 'number');
    const first = pixels
        ? t('editor.partDesign.menusPixels', String(inheritedPixels(path, form.pixels)))
        : t('editor.partDesign.menus');
    const options: SelectOption[] = [{ value: '', label: first }, ...field.choices.map((choice) => ({ value: choice.value, label: choice.label }))];
    if (held !== '' && !options.some((option) => option.value === held)) {
        options.push({ value: held, label: pixels ? t('editor.partDesign.pixels', held) : held });
    }
    const id = idOf(form, path);

    return (
        <FieldRow controlId={id} label={path === 'px' && !form.entry ? t('editor.partDesign.padding') : field.label}>
            <SelectInput
                id={id}
                value={held}
                options={options}
                disabled={form.set === null}
                width="full"
                onChange={(text): void => form.set?.(path, text === '' ? undefined : storedChoice(text))}
            />
        </FieldRow>
    );
}

/** A choice of the design: a few values as buttons, many as a list. */
export function ChoiceField(props: DesignControlProps): JSX.Element {
    return props.field.choices.length > SEGMENTED_LIMIT ? <ListedChoice {...props} /> : <SegmentedChoice {...props} />;
}

/** The corners of a part: square, soft or round, which is a pill for an item and a soft box for a column or a block. */
export function CornersField({ form, field, path }: DesignControlProps): JSX.Element {
    const { t } = usePage().translator;

    return (
        <FieldRow controlId={idOf(form, path)} label={field.label} labelFor={false}>
            <SegmentedControl
                label={field.label}
                value={cornerOf(field, valueAt(form.design, path))}
                options={CORNERS.map((corner) => ({ value: corner, label: t(CORNER_WORDS[corner]) }))}
                disabled={form.set === null}
                onChange={(chosen): void => {
                    const corner = CORNERS.find((one) => one === chosen);
                    if (corner !== undefined) {
                        form.set?.(path, cornerValue(field, corner));
                    }
                }}
            />
        </FieldRow>
    );
}
