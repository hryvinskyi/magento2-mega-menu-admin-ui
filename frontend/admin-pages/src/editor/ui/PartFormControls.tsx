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
 * what the part holds in it is carried as it is. A display rule is read as a sentence and edited in its own drawer.
 */
import type { ComponentType, JSX } from 'preact';
import { FieldRow, usePage } from '@hryvinskyi/admin-ui';
import { isFieldType, type FieldType } from '../domain/kind-descriptions.ts';
import { ScreenChips, ScreenWidths } from './PartFormScreens.tsx';
import { CardControl, SegmentControl, SwitchRow, ChoiceControl, FixedControl, FlagControl, NumberControl, TextControl } from './PartFormScalars.tsx';
import { PictureSizeControl, ShownPictureControl } from './PartFormPicture.tsx';
import { ReferenceControl } from './PartFormReference.tsx';
import { RecordControl, RecordsControl } from './PartFormRecords.tsx';
import { RuleControl } from './PartFormRule.tsx';
import { LinkedTitle, TitlesControl } from './PartFormTitles.tsx';
import { ReadText } from './PartFormRead.tsx';
import { readValue } from './field-values-read.ts';
import { useLinked } from './linked-naming.ts';
import { useTitleView } from './title-view.ts';
import type { ControlProps, NestedProps } from './PartFormTypes.ts';

/** A field's control, and whether it is one control the label can name, or a group of them. */
interface ControlEntry {
    readonly Control: ComponentType<ControlProps>;
    readonly named: boolean;
    readonly ownRow?: boolean;
}

const NOT_YET = 'editor.form.fixed.notYet';
const UNKNOWN = 'editor.form.fixed.unknown';

function NotYetControl({ id }: ControlProps): JSX.Element {
    return <FixedControl id={id} sentence={NOT_YET} />;
}

function UnknownControl({ id }: ControlProps): JSX.Element {
    return <FixedControl id={id} sentence={UNKNOWN} />;
}

const CONTROLS: { readonly [T in FieldType | NonNullable<NestedProps['control']>]: ControlEntry } = {
    text: { Control: TextControl, named: true },
    flag: { Control: FlagControl, named: true },
    number: { Control: NumberControl, named: true },
    choice: { Control: ChoiceControl, named: true },
    titles: { Control: TitlesControl, named: true },
    reference: { Control: ReferenceControl, named: true },
    destination: { Control: ReferenceControl, named: true },
    rule: { Control: RuleControl, named: false },
    segments: { Control: SegmentControl, named: false },
    cards: { Control: CardControl, named: false },
    highlight: { Control: SwitchRow, named: false, ownRow: true },
    badge: { Control: TextControl, named: true },
    address: { Control: TextControl, named: true },
    linkedTitle: { Control: LinkedTitle, named: false, ownRow: true },
    screens: { Control: ScreenChips, named: false },
    widths: { Control: ScreenWidths, named: false },
    record: { Control: RecordControl, named: false },
    records: { Control: RecordsControl, named: false },
    // The three types of a part's own design, which its own form draws; a part's fields hold none of them.
    colour: { Control: NotYetControl, named: false },
    icon: { Control: NotYetControl, named: false },
    picture: { Control: NotYetControl, named: false },
    shownPicture: { Control: ShownPictureControl, named: false },
    pictureFile: { Control: ShownPictureControl, named: false },
    pictureSize: { Control: PictureSizeControl, named: false, ownRow: true },
};

const UNKNOWN_TYPE: ControlEntry = { Control: UnknownControl, named: false };

/** The control for a type of field, whatever the type is: one the map does not know is unchangeable. */
const entryFor = (type: string): ControlEntry => (isFieldType(type) ? CONTROLS[type] : UNKNOWN_TYPE);

/** One field of a part: its label, and the control its type calls for or, for an admin who may only look, its value. */
export function FieldControl(control: NestedProps): JSX.Element {
    const { translator } = usePage();
    const linked = useLinked();
    const view = useTitleView().code;
    const text = control.readOnly ? readValue(control, { translator, linked, view }) : null;
    const { Control, named, ownRow } = control.control ? CONTROLS[control.control] : entryFor(control.field.type);
    if (ownRow && text === null) {
        return <Control {...control} Nested={FieldControl} />;
    }
    const screens = control.field.type === 'screens';
    const table = control.field.type === 'widths' && control.column !== undefined;
    const label = screens ? translator.t('editor.form.shownOn') : table ? translator.t('editor.form.table') : control.field.label;
    if (text !== null) {
        return (
            <FieldRow controlId={control.id} label={label} labelFor={false}>
                <ReadText id={control.id} text={text} />
            </FieldRow>
        );
    }
    const help = screens ? 'editor.form.screens' : table ? 'editor.form.widths' : undefined;
    const required = control.field.required && control.field.type !== 'reference' && control.control !== 'address';

    return (
        <FieldRow
            controlId={control.id}
            label={label}
            helpPlacement="below"
            help={help && control.screens ? translator.t(help, control.screens.label) : control.help ?? control.field.help}
            labelFor={named}
            tag={required ? translator.t('editor.form.required') : undefined}
        >
            <Control {...control} Nested={FieldControl} />
        </FieldRow>
    );
}
