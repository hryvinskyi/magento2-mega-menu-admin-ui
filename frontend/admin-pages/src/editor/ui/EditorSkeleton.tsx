/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The screen while the menu is read: the menu's column as a card of rows and the preview as a card holding one
 * block, laid out as the two regions stand once they are drawn, so nothing jumps when they arrive.
 */
import type { JSX } from 'preact';
import { Skeleton, usePage } from '@hryvinskyi/admin-ui';

/** The widths of the rows of the menu's column, in percent of the card. */
const ROWS = [46, 30, 58, 40, 52, 34, 44, 28, 38] as const;

/** The title bar of each card, in percent of the card. */
const COLUMN_HEAD = 38;
const PREVIEW_HEAD = 18;

/** The height of the preview's block, in pixels. */
const PREVIEW_HEIGHT = 420;

export function EditorSkeleton(): JSX.Element {
    const { t } = usePage().translator;
    const label = t('editor.loading');

    return (
        <div class="mega-menu-editor">
            <Skeleton label={label} head={COLUMN_HEAD} bars={ROWS} />
            <Skeleton label={label} head={PREVIEW_HEAD} bars={[]} block={PREVIEW_HEIGHT} />
        </div>
    );
}
