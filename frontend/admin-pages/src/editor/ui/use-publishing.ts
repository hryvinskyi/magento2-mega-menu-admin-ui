/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds making the menu live to the screen: whether the drawer that asks is open, where the publishing stands, and
 * the one request that publishes.
 *
 * An admin whose role may not publish holds no publishing at all — there is nothing to open and nothing to send —
 * which is why the way in is nothing rather than a control that refuses. Leaving the page aborts a publish in
 * flight; why a request failed goes to the logger, and the person reads the page's own words.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import type { Clock } from '../application/autosave.ts';
import type { MenuPublishing } from '../application/ports.ts';
import { publishDraft, type PublishStanding } from '../application/publishing.ts';

const UNPUBLISHED = 'The menu could not be published.';

/** What the publishing reaches: the endpoint an admin who may publish holds, and the clock. */
export interface PublishingPorts {
    /** Null when this admin's role may not publish. */
    readonly publishing: MenuPublishing | null;
    readonly clock: Clock;
}

export interface Publishing {
    readonly standing: PublishStanding;
    /** Whether the drawer that asks before publishing is open. */
    readonly asking: boolean;
    /** Opens that drawer; null when this admin may not publish. */
    readonly ask: (() => void) | null;
    /** Closes it, publishing nothing. */
    readonly leave: () => void;
    /** Publishes the stored draft and closes the drawer, which says where it stands. */
    readonly publish: () => void;
}

export function usePublishing(ports: PublishingPorts, logger: Logger): Publishing {
    const { publishing, clock } = ports;
    const [standing, stand] = useState<PublishStanding>({ kind: 'fresh' });
    const [asking, setAsking] = useState(false);
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNPUBLISHED, error)),
        [logger]
    );
    useEffect(() => (): void => request.cancel(), [request]);

    return useMemo((): Publishing => ({
        standing,
        asking: asking && publishing !== null,
        ask: publishing === null ? null : (): void => setAsking(true),
        leave: (): void => setAsking(false),
        publish: (): void => {
            setAsking(false);
            if (publishing !== null) {
                void publishDraft({ publishing, request, now: (): number => clock.now(), stand });
            }
        },
    }), [standing, asking, publishing, request, clock]);
}
