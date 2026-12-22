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
import type { WordedMoment } from '../domain/menu-versions.ts';
import type { MenuPublishing, PublishInput } from '../application/ports.ts';
import { publishDraft, type PublishStanding } from '../application/publishing.ts';

const UNPUBLISHED = 'The menu could not be published.';

/** What the publishing reaches: the endpoint an admin who may publish holds, and the draft it would publish. */
export interface PublishingPorts {
    /** Null when this admin's role may not publish. */
    readonly publishing: MenuPublishing | null;
    readonly revision: number | null;
    readonly stale: () => void;
    /** Told the revision that is sent, as it is sent. */
    readonly sent: (revision: number) => void;
}

export interface Publishing {
    readonly standing: PublishStanding;
    /** Whether the drawer that asks before publishing is open. */
    readonly asking: boolean;
    /** Opens that drawer; null when this admin may not publish. */
    readonly ask: (() => void) | null;
    /** Closes it, publishing nothing. */
    readonly leave: () => void;
    /**
     * Publishes the stored draft and closes the drawer, which says where it stands; `wentLive` is told once it is
     * live and since when, and `scheduled` when it goes live at a set time.
     */
    readonly publish: (
        chosen: Omit<PublishInput, 'revision'>,
        wentLive: (since: WordedMoment) => void,
        scheduled: (at: WordedMoment) => void
    ) => void;
}

export function usePublishing(ports: PublishingPorts, logger: Logger): Publishing {
    const { publishing, revision, stale, sent } = ports;
    const [standing, stand] = useState<PublishStanding>({ kind: 'fresh' });
    const [reviewed, review] = useState<number | null>(null);
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNPUBLISHED, error)),
        [logger]
    );
    useEffect(() => (): void => request.cancel(), [request]);

    return useMemo((): Publishing => ({
        standing,
        asking: reviewed !== null && reviewed === revision && publishing !== null,
        ask: publishing === null ? null : (): void => review(revision),
        leave: (): void => review(null),
        publish: (chosen, wentLive, scheduled): void => {
            review(null);
            if (publishing && reviewed !== null && reviewed === revision) {
                void publishDraft({
                    publishing, input: { ...chosen, revision: reviewed }, stale, sent, request, stand, wentLive, scheduled,
                });
            }
        },
    }), [standing, reviewed, revision, stale, sent, publishing, request]);
}
