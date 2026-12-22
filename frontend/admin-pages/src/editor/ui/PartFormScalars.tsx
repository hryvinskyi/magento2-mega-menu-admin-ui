/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The controls of the fields that hold one plain value — a text, a flag, a whole number, one of a list — and the one
 * that holds a value this screen does not edit.
 *
 * A text or a number that cannot be written yet (too long, outside its range, not a number) stays in the control with
 * the reason beside it, and the part keeps the value it had.
 */
import { createContext, type JSX } from 'preact';
import { useContext, useState } from 'preact/hooks';
import { fieldIds, RadioCards, SegmentedControl, SelectInput, Switch, TextInput, usePage, worded, type Phrase, type SelectOption } from '@hryvinskyi/admin-ui';
import { isAddress, outsideAddress } from '../domain/reference-kinds.ts';
import { readNumber, textProblem } from '../domain/field-values.ts';
import { ADDRESS_START } from '../domain/link-choice.ts';
import type { AddressNote } from './check-words.ts';
import type { ControlProps } from './PartFormTypes.ts';
import { LabelledSwitch } from './LabelledSwitch.tsx';

/** Why what was typed cannot be written, under the control it was typed in. */
export function Problem({ id, problem }: { readonly id: string; readonly problem: Phrase | null }): JSX.Element | null {
    const { translator } = usePage();

    return problem === null ? null : (
        <div id={fieldIds(id).error} role="alert" class="hui-field__error">{worded(translator, problem)}</div>
    );
}

const describedByProblem = (id: string, problem: Phrase | null): string | undefined =>
    (problem === null ? undefined : fieldIds(id).error);

/** What the shop last heard of an address outside it. */
export const AddressNoteContext = createContext<((url: string) => AddressNote | undefined) | undefined>(undefined);

/** Under an address outside the shop: what was last heard of it; a wrong one is the field's error. */
function AddressHelp({ id, note }: { readonly id: string; readonly note: AddressNote | undefined }): JSX.Element {
    const { t } = usePage().translator;

    return note?.wrong
        ? <div id={fieldIds(id).error} role="alert" class="hui-field__error">{note.text}</div>
        : <span class="hui-field__help">{[t('editor.form.nightly'), note?.text].filter(Boolean).join(' ')}</span>;
}

export function TextControl({ id, field, value, onChange, control, placeholder }: ControlProps): JSX.Element {
    const [typed, setTyped] = useState<string | null>(null);
    const shown = typed ?? (typeof value === 'string' ? value : '');
    const { t } = usePage().translator;
    const address = control === 'address';
    const problem = typed === null ? null : textProblem(field, typed);
    const invalid = address && !isAddress(shown);
    const outside = address && outsideAddress(shown);
    const heardOf = useContext(AddressNoteContext);
    const note = outside ? heardOf?.(shown) : undefined;
    const wrong = note?.wrong === true;
    const type = (text: string): void => {
        if (textProblem(field, text) === null && (!address || isAddress(text))) {
            setTyped(null);
            onChange(control === 'badge' ? [...text].slice(0, 12).join('') : text);
        } else {
            setTyped(text);
        }
    };

    return (
        <>
            <TextInput
                id={id}
                value={shown}
                onInput={type}
                mono={address}
                placeholder={address ? ADDRESS_START : control === 'badge' ? t('editor.form.none') : placeholder}
                invalid={problem !== null || invalid || wrong}
                describedBy={problem === null && !wrong ? undefined : fieldIds(id).error}
                width="full"
            />
            <Problem id={id} problem={problem} />
            {invalid && !problem && <span role="alert" class="hui-field__error">{t('editor.form.invalidAddress')}</span>}
            {outside && <AddressHelp id={id} note={note} />}
        </>
    );
}

export function NumberControl({ id, field, value, onChange }: ControlProps): JSX.Element {
    const [typed, setTyped] = useState<string | null>(null);
    const shown = typed ?? (typeof value === 'number' ? String(value) : '');
    const reading = typed === null ? null : readNumber(field, typed);
    const problem = reading === null || reading.ok ? null : reading.problem;
    const type = (text: string): void => {
        const read = readNumber(field, text);
        if (read.ok) {
            setTyped(null);
            onChange(read.value);
        } else {
            setTyped(text);
        }
    };

    return (
        <>
            <TextInput
                id={id}
                value={shown}
                onInput={type}
                invalid={problem !== null}
                describedBy={describedByProblem(id, problem)}
                width="short"
            />
            <Problem id={id} problem={problem} />
        </>
    );
}

export function FlagControl({ id, field, value, onChange }: ControlProps): JSX.Element {
    return <Switch id={id} label={field.label} checked={value === true} onChange={onChange} />;
}

export function ChoiceControl({ id, field, value, onChange }: ControlProps): JSX.Element {
    const { translator } = usePage();
    const held = typeof value === 'string' ? value : '';
    const options: SelectOption[] = field.choices.map((choice) => ({ value: choice.value, label: choice.label }));
    if (held === '') {
        options.unshift({ value: '', label: translator.t('editor.form.unset') });
    } else if (!options.some((option) => option.value === held)) {
        options.push({ value: held, label: held });
    }

    return (
        <SelectInput
            id={id}
            value={held}
            options={options}
            width="full"
            onChange={(chosen) => {
                if (chosen !== '') {
                    onChange(chosen);
                }
            }}
        />
    );
}

/** A field this screen shows and does not edit: what it holds is carried as it is, and the sentence says so. */
export function FixedControl({ id, sentence }: { readonly id: string; readonly sentence: string }): JSX.Element {
    const { translator } = usePage();

    return (
        <div role="group" aria-labelledby={fieldIds(id).label} class="mega-menu-editor__fixed">
            <p class="mega-menu-editor__nothing">{translator.t(sentence)}</p>
        </div>
    );
}

export function CardControl(props: ControlProps): JSX.Element {
    const { field, value, descriptionsByValue } = props;

    return (
        <RadioCards
            name={props.id} label={field.label} direction="column" variant="cards"
            value={typeof value === 'string' ? value : ''}
            options={field.choices.map((choice) => ({ ...choice, description: descriptionsByValue?.[choice.value] }))}
            onChange={props.onChange}
        />
    );
}

export function SegmentControl({ field, value, onChange }: ControlProps): JSX.Element {
    return (
        <SegmentedControl
            label={field.label} value={typeof value === 'string' ? value : ''}
            options={field.choices} onChange={onChange}
        />
    );
}

export function SwitchRow({ id, field, value, onChange, help }: ControlProps): JSX.Element {
    return (
        <LabelledSwitch id={id} label={field.label} help={help} checked={value === true} onChange={onChange} />
    );
}
