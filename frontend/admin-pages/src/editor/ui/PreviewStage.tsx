/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The box the preview's frames stand in: the storefront drawn at a screen's width and scaled down to the stage, so
 * the theme draws that screen's menu however narrow the stage is.
 *
 * It draws the frames of the stage and nothing else decides here: the drawing on the stage, the one loading out of
 * sight over it — invisible, out of reach of the pointer, the keyboard and assistive technology until it is swapped
 * in — and the one that was on the stage, under the one swapped in while that fades in. The frames stand in the order
 * they were asked for, which is the order they are swapped in, so a frame is never moved in the page: a frame moved
 * in the page loads its page again.
 *
 * The frames are the box's only frames, in that order, so whoever holds the box finds every frame of the stage, the
 * newest last.
 *
 * A status in a corner of the stage says, politely, when a drawing is on its way.
 */
import type { JSX, RefObject } from 'preact';
import type { FramedPage } from '../application/ports.ts';
import type { PreviewDrawing, StageFrames } from '../application/preview.ts';
import type { FrameFit } from '../domain/preview-frame.ts';

export interface PreviewStageProps {
    /** The frames on the stage. */
    readonly stage: StageFrames;
    readonly title: string;
    /** The width of the screen the storefront is drawn at. */
    readonly width: number;
    /** How the render fits the stage. */
    readonly fit: FrameFit;
    /** The stage's height, in pixels. */
    readonly height: number;
    readonly phone: boolean;
    /** Goes on the box, whose width the region measures and whose frames the screen hears. */
    readonly box: RefObject<HTMLDivElement>;
    /** The page could not be shown: the box is taken out of sight, not out of the page. */
    readonly hidden: boolean;
    /** What the corner of the stage says while a drawing is on its way; translated. Null says nothing. */
    readonly updating: string | null;
    /** The page of the drawing under `key` has loaded. */
    readonly onLoad: (key: string, frame: FramedPage) => void;
}

/** Where a frame stands on the stage. */
type FramePlace = 'leaving' | 'shown' | 'next';

interface PlacedFrame {
    readonly drawing: PreviewDrawing;
    readonly place: FramePlace;
}

/** The frames of the stage in the order they were asked for: the one leaving, the one shown, the one loading. */
const placed = (stage: StageFrames): readonly PlacedFrame[] => [
    ...(stage.leaving === null ? [] : [{ drawing: stage.leaving, place: 'leaving' as const }]),
    ...(stage.shown === null ? [] : [{ drawing: stage.shown.drawing, place: 'shown' as const }]),
    ...(stage.next === null ? [] : [{ drawing: stage.next, place: 'next' as const }]),
];

export function PreviewStage(props: PreviewStageProps): JSX.Element {
    const { stage, fit } = props;
    const frames = placed(stage);

    return (
        <div
            ref={props.box}
            class="mega-menu-editor__stage"
            data-phone={props.phone || undefined}
            hidden={props.hidden}
            style={{ height: `${String(props.height)}px` }}
        >
            {frames.map(({ drawing, place }) => (
                <iframe
                    key={drawing.key}
                    class={`mega-menu-editor__frame mega-menu-editor__frame--${place}`}
                    src={drawing.address}
                    title={props.title}
                    aria-hidden={place === 'shown' ? undefined : 'true'}
                    tabIndex={place === 'shown' ? undefined : -1}
                    style={{
                        left: `${String(fit.left)}px`,
                        width: `${String(props.width)}px`,
                        height: `${String(fit.frameHeight)}px`,
                        transform: `scale(${String(fit.scale)})`,
                    }}
                    onLoad={(event) => props.onLoad(drawing.key, event.currentTarget)}
                />
            ))}
            <p class="mega-menu-editor__updating" role="status" aria-live="polite">{props.updating ?? ''}</p>
        </div>
    );
}
