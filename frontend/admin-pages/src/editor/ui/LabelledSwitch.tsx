/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { fieldIds, Switch, type SwitchProps } from '@hryvinskyi/admin-ui';

interface LabelledSwitchProps extends Pick<SwitchProps, 'checked' | 'disabled' | 'onChange'> {
    readonly id: string;
    readonly label: string;
    readonly help?: string | undefined;
}

export function LabelledSwitch({ id, label, help, ...control }: LabelledSwitchProps): JSX.Element {
    const helpId = fieldIds(id).help;

    return (
        <div class="mega-menu-form__toggle">
            <Switch {...control} id={id} size="small" label={label} describedBy={help ? helpId : undefined} />
            <span>
                <label for={id}>{label}</label>
                {help && <span id={helpId} class="hui-field__help">{help}</span>}
            </span>
        </div>
    );
}
