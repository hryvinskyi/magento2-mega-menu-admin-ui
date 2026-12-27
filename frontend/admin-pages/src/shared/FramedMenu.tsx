/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { JSX } from 'preact';
import { useCallback } from 'preact/hooks';
import { readFromThePreview, type ToThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { FramedPage, type FramedPageProps } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';

/** How long the shop is given to draw the menu, in milliseconds. */
const PATIENCE = 20_000;

interface Props extends Pick<FramedPageProps, 'src' | 'width' | 'height' | 'words'> {
    /** What the frame is told once it listens, and again whenever it changes; null when there is nothing to tell. */
    readonly tell: ToThePreview | null;
    readonly reload: () => void;
    /** Hears the click key of the bar item a person picks in the menu. */
    readonly picked?: (key: string) => void;
}

/**
 * The menu itself, on a page of the shop drawn to fill its element.
 *
 * The shop keeps what it was asked to draw for a short time and draws another version afterwards. It says so, and then
 * the frame is taken away for good: a menu nobody asked for is worse than none.
 */
export function FramedMenu({ tell, picked, ...page }: Props): JSX.Element {
    const heard = useCallback((posted: unknown) => {
        const said = readFromThePreview(posted);
        if (said?.type === 'barItemPicked') {
            picked?.(said.key);
        }
        if (said?.type === 'drawn' && said.outcome === 'expired') {
            return 'gone';
        }

        return said?.type === 'ready' ? 'drawn' : null;
    }, [picked]);

    return <FramedPage {...page} className="mega-menu-frame" greatest={Infinity} patience={PATIENCE} talk={{ heard, tell }} />;
}
