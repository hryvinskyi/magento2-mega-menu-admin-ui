/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds choosing a picture in the media gallery to a control: whether a choice is being made, whether the gallery
 * could not be opened, and what to do with the path that comes back. Leaving the screen, or choosing again, cancels
 * the choice being made, which then answers nothing.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { PictureChoosing } from '../application/ports.ts';

export interface PictureChoice {
    /** Whether the gallery is open for a choice. */
    readonly busy: boolean;
    /** Whether the gallery could not be opened the last time it was asked for. */
    readonly failed: boolean;
    /** Opens the gallery; the path of the file chosen goes to `picked`, and a closed gallery goes nowhere. */
    readonly choose: () => void;
}

export function usePictureChoice(pictures: PictureChoosing | null, picked: (path: string) => void): PictureChoice {
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const running = useRef<AbortController | null>(null);
    const latest = useRef(picked);
    latest.current = picked;
    useEffect(() => () => running.current?.abort(), []);

    const choose = (): void => {
        if (pictures === null) {
            return;
        }
        running.current?.abort();
        const choosing = new AbortController();
        running.current = choosing;
        setBusy(true);
        setFailed(false);
        const closed = (): void => {
            if (!choosing.signal.aborted) {
                setBusy(false);
            }
        };
        void pictures.choose(choosing.signal, closed).then(
            (path) => {
                if (choosing.signal.aborted) {
                    return;
                }
                setBusy(false);
                if (path !== null) {
                    latest.current(path);
                }
            },
            () => {
                if (!choosing.signal.aborted) {
                    setBusy(false);
                    setFailed(true);
                }
            }
        );
    };

    return { busy, failed, choose };
}
