/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * An icon of a set, drawn by what its set says of all its icons: a set of filled shapes and a set of strokes each
 * keep their own look. It is decoration; what holds it names it.
 */
import type { JSX } from 'preact';
import type { DrawnIcon, IconLook } from '../domain/icons.ts';

export interface SetIconProps {
    readonly look: IconLook;
    readonly icon: DrawnIcon;
    /** Its width and height in pixels. */
    readonly size: number;
}

export function SetIcon({ look, icon, size }: SetIconProps): JSX.Element {
    return (
        <svg {...look.attributes} viewBox={look.viewBox} width={size} height={size} aria-hidden="true" focusable="false">
            {icon.paths.map((path) => <path key={path} d={path} />)}
        </svg>
    );
}
