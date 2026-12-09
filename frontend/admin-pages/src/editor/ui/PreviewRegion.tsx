/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The region of the screen that holds the preview: the storefront itself, drawing the saved draft of the menu for the
 * store view picked above it, in a frame of the editor's page.
 *
 * It is the real storefront rather than a picture of it drawn here, so the preview shows what a visitor would see,
 * for every kind of block and every shape of submenu, without a line of markup being copied into this island. The
 * address of the frame is read from the preview the store view has: the signature needs the installation's key, so
 * the page cannot write or alter one, and a store view the menu has no address for is not offered.
 *
 * The draft saves itself, so the preview follows the saves rather than the keystrokes: it says it is a moment behind
 * while a change waits to be saved, and that it is frozen at the last saved draft when the saving has stopped. A
 * preview that cannot be shown says which of three things it is and leaves the rest of the screen working: the shop
 * has none, the store view shows no mega menu, or the storefront would not be framed here.
 *
 * The storefront is drawn at a desktop width and scaled down to the column, so the theme draws the menu as a bar
 * however narrow the column is.
 *
 * The render inside the frame is a document of its own and speaks to this one by posting messages. The region keeps
 * hold of the frame it drew, so that only what that frame posts, from the origin its own address names, is heard at
 * all.
 */
import type { JSX } from 'preact';
import { StoreViewPicker, usePage, type StoreView } from '@hryvinskyi/admin-ui';
import type { Timers } from '../application/autosave.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import type { PreviewFrames } from '../application/ports.ts';
import { originOf } from '../application/preview-messages.ts';
import type { StorePreview } from '../application/preview.ts';
import { PreviewStage } from './PreviewStage.tsx';
import { PreviewStrips } from './PreviewStrips.tsx';
import { usePreview } from './use-preview.ts';
import { usePreviewMessages, type PreviewListening } from './use-preview-messages.ts';

export interface PreviewRegionProps {
    /** The signed address of the preview for each store view the menu serves; none when the shop has no preview. */
    readonly previews: readonly StorePreview[];
    /** The store views of the shop, by name. */
    readonly stores: readonly StoreView[];
    /** The draft on the screen. */
    readonly draft: DraftOnScreen;
    /** Reads what a loaded frame shows. */
    readonly frames: PreviewFrames;
    readonly timers: Timers;
    /** What the render in the frame says and who hears it; nothing when this screen listens to no preview. */
    readonly listening?: PreviewListening | null | undefined;
    /**
     * The store view the screen is looking at; null while the person has picked none. The screen holds it, not this
     * region, because the drawer that adds to the menu searches the shop in the same store view.
     */
    readonly picked?: number | null | undefined;
    /** A store view was picked above the preview. */
    readonly onPick?: ((storeId: number) => void) | undefined;
}

const HEADING = 'mega-menu-editor-preview-title';
const PICKER = 'mega-menu-editor-preview-store';

export function PreviewRegion(props: PreviewRegionProps): JSX.Element {
    const { previews, stores, draft, frames, timers, listening } = props;
    const { translator } = usePage();
    const preview = usePreview(previews, draft, frames, timers, props.picked ?? null, props.onPick);
    const title = translator.t('editor.preview.title');
    const chosen = preview.chosen;
    const framed = usePreviewMessages(listening, chosen === null ? null : originOf(chosen.address));
    const offered = previews.flatMap((one) => stores.filter((store) => store.id === one.storeId));

    return (
        <section class="mega-menu-editor__preview" aria-labelledby={HEADING}>
            <h2 class="mega-menu-editor__region-title" id={HEADING}>{title}</h2>
            {chosen === null ? (
                <p class="mega-menu-editor__nothing">{translator.t('editor.preview.unavailable')}</p>
            ) : (
                <>
                    {offered.length > 1 ? (
                        <StoreViewPicker
                            id={PICKER}
                            stores={offered}
                            value={chosen.storeId}
                            onChange={(storeId) => storeId === null ? undefined : preview.choose(storeId)}
                            label={translator.t('editor.preview.store')}
                            allowAll={false}
                        />
                    ) : null}
                    <PreviewStrips standing={preview.standing} verdict={preview.verdict} />
                    <PreviewStage
                        address={chosen.address}
                        title={title}
                        frameKey={preview.frameKey}
                        frameRef={framed}
                        hidden={preview.verdict === 'refused'}
                        onLoad={preview.loaded}
                    />
                </>
            )}
        </section>
    );
}
