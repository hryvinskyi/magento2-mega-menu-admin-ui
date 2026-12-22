/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The drawing of the icon a part has now, for one chosen from a set: read by its set and name, or handed over by the
 * drawer it was just picked in. Until it has come, and when the shop cannot give it, there is none, and the form names
 * the icon all the same.
 */
import { useContext, useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, settle } from '@hryvinskyi/admin-ui';
import type { NamedIcon } from '../application/ports.ts';
import type { IconChoice } from '../domain/icons.ts';
import { IconPortsContext } from './icon-ports.ts';

const UNREAD = 'The icon of the part could not be read.';

/** An icon's drawing beside the set it belongs to. */
export interface SetDrawing extends NamedIcon {
    readonly set: string;
}

export interface NamedIconControls {
    readonly drawing: SetDrawing | null;
    /** Hands over a drawing the screen already has. */
    keep(drawing: SetDrawing): void;
}

export function useNamedIcon({ set, name }: IconChoice): NamedIconControls {
    const { finding, logger } = useContext(IconPortsContext);
    const [kept, keep] = useState<SetDrawing | null>(null);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNREAD, error)), [logger]);
    const drawing = kept !== null && kept.set === set && kept.icon.name === name ? kept : null;
    const missing = set !== '' && drawing === null;
    useEffect(() => {
        if (finding !== null && missing) {
            void request.run((signal) => finding.named(set, name, signal)).then((outcome) => settle(outcome, {
                done: (named) => {
                    if (named !== null) {
                        keep({ ...named, set });
                    }
                },
                failed: () => undefined,
            }));
        }

        return (): void => request.cancel();
    }, [finding, request, set, name, missing]);

    return { drawing, keep };
}
