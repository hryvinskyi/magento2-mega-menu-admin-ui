/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import type { ComponentChildren, JSX, Ref } from 'preact';
import { usePage } from '@hryvinskyi/admin-ui';
import type { Timers } from '../application/autosave.ts';
import type { DraftOnScreen } from '../application/editor-state.ts';
import type { PreviewFrames } from '../application/ports.ts';
import type { LiveControls } from './use-live-preview.ts';
import type { StorePreview } from '../application/preview.ts';
import type { Viewed } from '../application/view-as.ts';
import { DESKTOP_HEIGHT, fitFrame, fitPhone } from '../domain/preview-frame.ts';
import { PreviewStage } from './PreviewStage.tsx';
import { PreviewStrips } from './PreviewStrips.tsx';
import { useMeasuredWidth } from './use-measured-width.ts';
import { usePreview } from './use-preview.ts';
import type { PreviewListening } from './use-preview-messages.ts';

export interface PreviewRegionProps {
    readonly panel?: Ref<HTMLDivElement>;
    readonly children?: ComponentChildren;
    /** The signed address of the preview for each store view the menu serves; none when the shop has no preview. */
    readonly previews: readonly StorePreview[];
    /** The draft on the screen. */
    readonly draft: DraftOnScreen;
    /** Reads what a loaded frame shows. */
    readonly frames: PreviewFrames;
    readonly timers: Timers;
    /** The width of the screen the storefront is drawn at, in pixels. */
    readonly width: number;
    readonly live?: LiveControls;
    readonly retryVisit?: (() => void) | undefined;
    /** What the render in the frame says and who hears it; nothing when this screen listens to no preview. */
    readonly listening?: PreviewListening | null | undefined;
    /**
     * The store view the screen is looked at in; null draws the first the menu has a preview for. The screen holds it,
     * not this region, because the titles, the tree and the adding follow the same store view.
     */
    readonly picked?: number | null | undefined;
    /** The address the server signed for the visit the preview is drawn for; nothing draws the store view's own. */
    readonly view?: Viewed | null | undefined;
    /** What stands above the frame: how the preview is drawn. */
    readonly controls?: ComponentChildren;
    /** The line under the frame; translated. Nothing draws none. */
    readonly note?: string | undefined;
}

export function PreviewRegion(props: PreviewRegionProps): JSX.Element {
    const { previews, draft, frames, timers, listening, width } = props;
    const { translator } = usePage();
    const box = useMeasuredWidth<HTMLDivElement>();
    const preview = usePreview(previews, draft, frames, timers, props.picked ?? null, props.view ?? null,
        props.live, listening, box.ref);
    const title = translator.t('editor.preview.title');
    const chosen = preview.chosen;
    const phone = props.live?.wanted.phone === true;
    const fit = phone ? fitPhone(box.width) : fitFrame(box.width, width, DESKTOP_HEIGHT);
    const refused = preview.says.verdict === 'refused';

    return (
        <section class="mega-menu-editor__right" aria-label={title}>
            <div class="mega-menu-editor__preview" ref={props.panel ?? null}>
                {chosen === null ? (
                    <p class="mega-menu-editor__nothing">{translator.t('editor.preview.unavailable')}</p>
                ) : (
                    <>
                        {props.controls}
                        <PreviewStrips standing={preview.standing} says={preview.says} refusal={preview.refusal}
                            retryVisit={props.retryVisit} campaign={!!props.live?.persisted} />
                        <PreviewStage
                            stage={preview.stage}
                            title={title}
                            width={width}
                            fit={fit}
                            height={phone ? Math.round((fit.frameHeight + 18) * fit.scale) + 40
                                : Math.round(fit.frameHeight * fit.scale)}
                            phone={phone}
                            box={box.ref}
                            hidden={refused}
                            updating={preview.says.updating ? translator.t('editor.preview.updating') : null}
                            onLoad={preview.loaded}
                        />
                        <div class="mega-menu-editor__stage-foot">
                            {props.note === undefined ? null : <p class="mega-menu-editor__stage-note">{props.note}</p>}
                            {refused ? null : (
                                <span class="mega-menu-editor__stage-size">
                                    {translator.t('editor.preview.size', String(width), String(fit.percent))}
                                </span>
                            )}
                        </div>
                    </>
                )}
            </div>
            {props.children}
        </section>
    );
}
