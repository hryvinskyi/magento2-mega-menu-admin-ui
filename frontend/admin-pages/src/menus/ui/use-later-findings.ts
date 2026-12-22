/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How much more of each menu's saved draft needs a look than the list was drawn with; nothing until the drafts are
 * written and their bars measured. That is done once the list is there, and again when a menu joins it: a rename or a
 * delete changes no draft. A failure goes to the logger, and the list keeps what its checks found.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import type { FindLaterFindings, LaterFindings } from '../application/ports.ts';
import type { MenuRow } from '../domain/model.ts';

const UNFOUND = 'The drafts of the menus could not be looked at.';
const NOTHING: LaterFindings = new Map();
const NONE: ReadonlySet<number> = new Set();

export function useLaterFindings(find: FindLaterFindings, menus: readonly MenuRow[], logger: Logger): LaterFindings {
    const [found, tell] = useState(NOTHING);
    const asked = useRef(NONE);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNFOUND, error)), [logger]);
    useEffect(() => () => request.cancel(), [request]);
    useEffect(() => {
        if (menus.every(({ id }) => asked.current.has(id))) {
            return;
        }
        asked.current = new Set(menus.map(({ id }) => id));
        void request.run(find).then((outcome) => {
            if (outcome.kind === 'done') {
                tell(outcome.value);
            }
        });
    }, [menus, find, request]);
    return found;
}
