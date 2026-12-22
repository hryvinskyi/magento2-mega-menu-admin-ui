/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Settings a campaign takes from the regular menu, under a line that says so. A campaign changes the menu's items;
 * what is set here is one for the menu, so its controls cannot be used, and the line leads to where they can.
 */
import type { ComponentChildren, JSX } from 'preact';
import { Button, Notice, usePage } from '@hryvinskyi/admin-ui';

export interface RegularMenuOnlyProps {
    /** Translated: what belongs to the regular menu. */
    readonly says: string;
    /** Opens the regular menu; null while another version may not be opened. */
    readonly onOpen: (() => void) | null;
    readonly children: ComponentChildren;
}

export function RegularMenuOnly({ says, onOpen, children }: RegularMenuOnlyProps): JSX.Element {
    const { t } = usePage().translator;

    return (
        <div class="mega-menu-editor__regular">
            <Notice tone="info" icon="info">
                <span>{says}</span>
                {' '}
                <Button variant="link" disabled={onOpen === null} onClick={() => onOpen?.()}>
                    {t('editor.campaign.regular.open')}
                </Button>
            </Notice>
            {children}
        </div>
    );
}
