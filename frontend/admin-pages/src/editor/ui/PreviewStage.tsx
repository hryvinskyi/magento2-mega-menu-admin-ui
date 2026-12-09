/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The box the preview's frame stands in: the storefront drawn at a desktop width and scaled down to the width of the
 * column, so the theme draws the menu as a bar however narrow the column is.
 *
 * The box is as wide as the column and as tall as the scaled frame, so nothing below it is pushed off the page and no
 * empty band is left under the frame. The frame is scaled from its top left corner.
 */
import type { JSX, RefObject } from 'preact';
import type { FramedPage } from '../application/ports.ts';
import { DESKTOP_RENDER, fitFrame } from '../domain/preview-frame.ts';
import { useMeasuredWidth } from './use-measured-width.ts';

export interface PreviewStageProps {
    /** The signed address the frame draws. */
    readonly address: string;
    readonly title: string;
    /** Changes with every drawing of the frame, so a new key is a frame drawn again. */
    readonly frameKey: string;
    /** Receives the frame the stage draws, so the screen can tell which window a message came from. */
    readonly frameRef: RefObject<HTMLIFrameElement>;
    /** The page could not be shown: the box is taken out of sight, not out of the page. */
    readonly hidden: boolean;
    /** The frame has loaded. */
    readonly onLoad: (frame: FramedPage) => void;
}

export function PreviewStage(props: PreviewStageProps): JSX.Element {
    const column = useMeasuredWidth<HTMLDivElement>();
    const fit = fitFrame(column.width, DESKTOP_RENDER);

    return (
        <div
            ref={column.ref}
            class="mega-menu-editor__stage"
            hidden={props.hidden}
            style={{ height: `${String(fit.boxHeight)}px` }}
        >
            <iframe
                key={props.frameKey}
                ref={props.frameRef}
                class="mega-menu-editor__frame"
                src={props.address}
                title={props.title}
                hidden={props.hidden}
                style={{
                    width: `${String(DESKTOP_RENDER.width)}px`,
                    height: `${String(DESKTOP_RENDER.height)}px`,
                    transform: `scale(${String(fit.scale)})`,
                }}
                onLoad={(event) => props.onLoad(event.currentTarget)}
            />
        </div>
    );
}
