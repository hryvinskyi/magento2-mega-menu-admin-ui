/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The field that says what opens under an item — nothing, a dropdown, a panel, tabs — offering the shapes that open
 * where the item stands. It shows the shape being chosen while that shape waits for what it needs, and the shape the
 * item holds otherwise.
 */
import type { JSX } from 'preact';
import { FieldRow, SelectInput, usePage } from '@hryvinskyi/admin-ui';
import type { FieldChoice, FieldDescription } from '../domain/kind-descriptions.ts';

export interface SubmenuFieldProps {
    readonly id: string;
    readonly field: FieldDescription;
    readonly offered: readonly FieldChoice[];
    /** The shape shown: the one being chosen, else the one the item holds; null when neither says. */
    readonly shown: string | null;
    readonly readOnly: boolean;
    readonly onChoose: (shape: string) => void;
}

export function SubmenuField({ id, field, offered, shown, readOnly, onChoose }: SubmenuFieldProps): JSX.Element {
    const { translator } = usePage();
    const options = offered.map((choice) => ({ value: choice.value, label: choice.label }));
    if (shown === null) {
        options.unshift({ value: '', label: translator.t('editor.form.unset') });
    }

    return (
        <FieldRow controlId={id} label={field.label}>
            <SelectInput
                id={id}
                value={shown ?? ''}
                options={options}
                disabled={readOnly}
                width="full"
                onChange={(chosen) => {
                    if (chosen !== '') {
                        onChoose(chosen);
                    }
                }}
            />
        </FieldRow>
    );
}
