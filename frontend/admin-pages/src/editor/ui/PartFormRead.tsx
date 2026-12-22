/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { Button, fieldIds, Icon } from '@hryvinskyi/admin-ui';

interface ReadProps {
    readonly id: string;
    readonly icon: string;
    readonly value: string;
    readonly action?: { readonly label: string; readonly run: () => void } | undefined;
}

/** What a field holds, as an admin who may only look reads it. */
export function ReadText({ id, text }: { readonly id: string; readonly text: string }): JSX.Element {
    return <div class="mega-menu-form__value" role="group" aria-labelledby={fieldIds(id).label}>{text}</div>;
}

export function ReadField({ id, icon, value, action }: ReadProps): JSX.Element {
    return (
        <div class="mega-menu-form__read" role="group" aria-labelledby={fieldIds(id).label}>
            <Icon name={icon} size={18} />
            <span>{value}</span>
            {action && <Button variant="link" onClick={action.run}>{action.label}</Button>}
        </div>
    );
}
