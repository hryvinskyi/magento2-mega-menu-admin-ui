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
import { usePage } from '@hryvinskyi/admin-ui';
import { FieldControl } from './PartFormControls.tsx';
import type { Descriptions, FieldChoice, FieldDescription } from '../domain/kind-descriptions.ts';

export interface SubmenuFieldProps {
    readonly id: string;
    readonly field: FieldDescription;
    readonly descriptions: Descriptions;
    readonly offered: readonly FieldChoice[];
    /** The shape shown: the one being chosen, else the one the item holds; null when neither says. */
    readonly shown: string | null;
    readonly readOnly: boolean;
    readonly onChoose: (shape: string) => void;
}

const shapes: ReadonlyMap<string, readonly [string, string]> = new Map([
    ['none', ['editor.form.none', 'editor.form.sub.none']],
    ['drop', ['editor.tree.sub.drop', 'editor.form.sub.drop']],
    ['mega', ['editor.tree.sub.mega', 'editor.form.sub.mega']],
    ['tabs', ['editor.tree.sub.tabs', 'editor.form.sub.tabs']],
]);

export function SubmenuField({ id, field, descriptions, offered, shown, readOnly, onChoose }: SubmenuFieldProps): JSX.Element {
    const { t } = usePage().translator;
    const choices = offered.map(({ value, label }) => {
        const words = shapes.get(value);

        return { value, label: words ? t(words[0]) : label };
    });
    const words = shapes.get(shown ?? '');

    return (
        <FieldControl
            id={id} control="segments" field={{ ...field, label: t('editor.form.kind'), choices }}
            descriptions={descriptions} value={shown} readOnly={readOnly}
            help={words && t(words[1])} onChange={(value) => {
                if (typeof value === 'string') {
                    onChoose(value);
                }
            }}
        />
    );
}
