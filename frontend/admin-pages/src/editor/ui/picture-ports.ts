/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The ways to the media gallery a field of a part's form takes: choosing a picture in it, and reading what a chosen
 * picture is. The form's controls read them through the context, so the field of a picture reaches them without every
 * control between the screen and it passing them on.
 */
import { createContext } from 'preact';
import type { PictureChoosing, PictureFiles } from '../application/ports.ts';

export interface PicturePorts {
    /** Choosing a picture; null where the gallery cannot be opened. */
    readonly choosing: PictureChoosing | null;
    /** Reading a picture's size and weight; null where nothing can. */
    readonly files: PictureFiles | null;
}

export const PicturePortsContext = createContext<PicturePorts>({ choosing: null, files: null });
