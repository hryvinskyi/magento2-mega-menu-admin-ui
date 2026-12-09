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
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { fieldIds, SelectInput, Switch, TextInput, usePage, worded, type Phrase, type SelectOption } from '@hryvinskyi/admin-ui';
import { readNumber, textProblem } from '../domain/field-values.ts';
import type { ControlProps } from './PartFormTypes.ts';

/** Why what was typed cannot be written, under the control it was typed in. */
export function Problem({ id, problem }: { readonly id: string; readonly problem: Phrase | null }): JSX.Element | null {
    const { translator } = usePage();

    return problem === null ? null : (
        <div id={fieldIds(id).error} role="alert" class="hui-field__error">{worded(translator, problem)}</div>
    );
}

const describedByProblem = (id: string, problem: Phrase | null): string | undefined =>
    (problem === null ? undefined : fieldIds(id).error);

export function TextControl({ id, field, value, readOnly, onChange }: ControlProps): JSX.Element {
    const [typed, setTyped] = useState<string | null>(null);
    const shown = typed ?? (typeof value === 'string' ? value : '');
    const problem = typed === null ? null : textProblem(field, typed);
    const type = (text: string): void => {
        if (textProblem(field, text) === null) {
            setTyped(null);
            onChange(text);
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
                disabled={readOnly}
                invalid={problem !== null}
                describedBy={describedByProblem(id, problem)}
                width="full"
            />
            <Problem id={id} problem={problem} />
        </>
    );
}

export function NumberControl({ id, field, value, readOnly, onChange }: ControlProps): JSX.Element {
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
                disabled={readOnly}
                invalid={problem !== null}
                describedBy={describedByProblem(id, problem)}
                width="short"
            />
            <Problem id={id} problem={problem} />
        </>
    );
}

export function FlagControl({ id, field, value, readOnly, onChange }: ControlProps): JSX.Element {
    return <Switch id={id} label={field.label} checked={value === true} disabled={readOnly} onChange={onChange} />;
}

export function ChoiceControl({ id, field, value, readOnly, onChange }: ControlProps): JSX.Element {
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
            disabled={readOnly}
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
