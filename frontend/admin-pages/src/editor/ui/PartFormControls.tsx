/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The map from a type of field to the control that edits it, and the field they are all drawn in.
 *
 * The map is typed over the set of types the engine publishes, so a type left out does not compile; a type this screen
 * has never heard of — one a later release of the engine brings — is drawn as unchangeable with a word saying so, and
 * what the part holds in it is carried as it is. A display rule, the screens a part is hidden on and the widths a
 * column takes are shown as unchangeable too: this screen does not edit them.
 */
import type { ComponentType, JSX } from 'preact';
import { FieldRow, usePage } from '@hryvinskyi/admin-ui';
import { isFieldType, type FieldType } from '../domain/kind-descriptions.ts';
import { ChoiceControl, FixedControl, FlagControl, NumberControl, TextControl } from './PartFormScalars.tsx';
import { ReferenceControl } from './PartFormReference.tsx';
import { RecordControl, RecordsControl } from './PartFormRecords.tsx';
import { TitlesControl } from './PartFormTitles.tsx';
import type { ControlProps, NestedProps } from './PartFormTypes.ts';

/** A field's control, and whether it is one control the label can name, or a group of them. */
interface ControlEntry {
    readonly Control: ComponentType<ControlProps>;
    readonly named: boolean;
}

const NOT_YET = 'editor.form.fixed.notYet';
const UNKNOWN = 'editor.form.fixed.unknown';

function NotYetControl({ id }: ControlProps): JSX.Element {
    return <FixedControl id={id} sentence={NOT_YET} />;
}

function UnknownControl({ id }: ControlProps): JSX.Element {
    return <FixedControl id={id} sentence={UNKNOWN} />;
}

const CONTROLS: { readonly [T in FieldType]: ControlEntry } = {
    text: { Control: TextControl, named: true },
    flag: { Control: FlagControl, named: true },
    number: { Control: NumberControl, named: true },
    choice: { Control: ChoiceControl, named: true },
    titles: { Control: TitlesControl, named: true },
    reference: { Control: ReferenceControl, named: true },
    rule: { Control: NotYetControl, named: false },
    screens: { Control: NotYetControl, named: false },
    widths: { Control: NotYetControl, named: false },
    record: { Control: RecordControl, named: false },
    records: { Control: RecordsControl, named: false },
};

const UNKNOWN_TYPE: ControlEntry = { Control: UnknownControl, named: false };

/** The control for a type of field, whatever the type is: one the map does not know is unchangeable. */
const entryFor = (type: string): ControlEntry => (isFieldType(type) ? CONTROLS[type] : UNKNOWN_TYPE);

/** One field of a part: its label, the control its type calls for, and the reason it is needed when it is. */
export function FieldControl({ needed, ...control }: NestedProps): JSX.Element {
    const { translator } = usePage();
    const { Control, named } = entryFor(control.field.type);
    const required = control.field.required || needed === true;

    return (
        <FieldRow
            controlId={control.id}
            label={control.field.label}
            labelFor={named}
            tag={required ? translator.t('editor.form.required') : undefined}
        >
            <Control {...control} needed={needed} Nested={FieldControl} />
        </FieldRow>
    );
}
