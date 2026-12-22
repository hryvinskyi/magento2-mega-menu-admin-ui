/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/** The settings a part has beside the ones its inspector is made of, closed until somebody asks for them. */
import { toChildArray, type ComponentChildren, type JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';

export interface MoreSettingsProps {
    /** The part they are the settings of. */
    readonly id: string;
    readonly children: ComponentChildren;
}

export function MoreSettings({ id, children }: MoreSettingsProps): JSX.Element | null {
    const { t } = usePage().translator;
    const heading = `mega-menu-more-${id}`;

    return toChildArray(children).length === 0 ? null : (
        <details class="hui-disclosure mega-menu-form__more" aria-labelledby={heading}>
            <summary id={heading} class="hui-disclosure__summary">{t('editor.block.more')}</summary>
            <div class="hui-disclosure__body mega-menu-form__section">{children}</div>
        </details>
    );
}
