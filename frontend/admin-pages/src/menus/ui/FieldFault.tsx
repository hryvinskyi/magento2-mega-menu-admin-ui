/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What is wrong with a field, under it in the kit's error look, announced as it appears. Its id is the one the
 * field's control names in `aria-describedby`, so a screen reader reads the fault with the control.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Icon } from '@hryvinskyi/admin-ui';

/** The id of the fault of the control with `controlId`. */
export const faultId = (controlId: string): string => `${controlId}-fault`;

export function FieldFault({ controlId, children }: { readonly controlId: string; readonly children: ComponentChildren }): JSX.Element {
    return (
        <div id={faultId(controlId)} class="hui-field__error" role="alert">
            <Icon name="error" size={16} filled />
            {children}
        </div>
    );
}
