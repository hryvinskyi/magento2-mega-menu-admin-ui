/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The region of the screen that holds the preview: the storefront itself, drawing the saved draft of the menu, in a
 * frame of the editor's page.
 *
 * It is the real storefront rather than a picture of it drawn here, so the preview shows what a visitor would see,
 * for every kind of block and every shape of submenu, without a line of markup being copied into this island. A
 * shop whose storefront cannot draw a preview has no address to frame, and the region says so while the rest of the
 * screen works.
 */
import type { JSX } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';

export interface PreviewRegionProps {
    /** The address of the preview of the saved draft; null when this shop has none. */
    readonly address: string | null;
}

const HEADING = 'mega-menu-editor-preview-title';

export function PreviewRegion({ address }: PreviewRegionProps): JSX.Element {
    const { translator } = usePage();
    const title = translator.t('editor.preview.title');

    return (
        <section class="mega-menu-editor__preview" aria-labelledby={HEADING}>
            <h2 class="mega-menu-editor__region-title" id={HEADING}>{title}</h2>
            {address === null
                ? <p class="mega-menu-editor__nothing">{translator.t('editor.preview.unavailable')}</p>
                : <iframe class="mega-menu-editor__frame" src={address} title={title} />}
        </section>
    );
}
