/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Making the menu live, as the screen holds it: where the publishing stands, and the one request that moves it on.
 *
 * A conflict invalidates the whole draft. The editor owns the reload action for both save and publish conflicts.
 */
import { settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import type { WordedMoment } from '../domain/menu-versions.ts';
import type { MenuPublishing, PublishAnswer, PublishInput } from './ports.ts';

interface PublishStandings {
    scheduled: { readonly liveFrom: WordedMoment };
    timeNotAhead: Record<never, never>;
    /** Nothing has been published or refused since the screen opened. */
    fresh: Record<never, never>;
    /** A publish is on its way. */
    sending: Record<never, never>;
    /** The draft is live. */
    published: Record<never, never>;
    /** The draft does not differ from what is live, so nothing was published. */
    nothingToPublish: Record<never, never>;
    /** The publish failed as a request. */
    failed: { readonly failure: RequestFailure };
}

export type PublishStandingKind = keyof PublishStandings;

export type PublishStanding<K extends PublishStandingKind = PublishStandingKind> =
    { [P in K]: { readonly kind: P } & PublishStandings[P] }[K];

export interface PublishDeps {
    readonly publishing: MenuPublishing;
    readonly input: PublishInput;
    readonly stale: () => void;
    /** The one request of the publishing, so an asking cannot be answered by the one before it. */
    readonly request: LatestRequest;
    readonly stand: (standing: PublishStanding) => void;
    /** Told once the stored draft is live, and since when. */
    readonly wentLive: (since: WordedMoment) => void;
    readonly scheduled: (at: WordedMoment) => void;
    /** Told the revision that is sent, as it is sent: it may be live before an answer comes back, or without one. */
    readonly sent: (revision: number) => void;
}

/** What each answer of the engine leaves the screen standing at. */
const answers: {
    readonly [K in PublishAnswer['kind']]: (answer: PublishAnswer<K>, deps: PublishDeps) => PublishStanding;
} = {
    stale: (_answer, deps) => {
        deps.stale();
        return { kind: 'fresh' };
    },
    timeNotAhead: () => ({ kind: 'timeNotAhead' }),
    scheduled: (answer, deps) => {
        deps.scheduled(answer.liveFrom);
        return answer;
    },
    published: (answer, deps) => {
        deps.wentLive(answer.liveFrom);

        return { kind: 'published' };
    },
    nothingToPublish: () => ({ kind: 'nothingToPublish' }),
};

const answered = <K extends PublishAnswer['kind']>(answer: PublishAnswer<K>, deps: PublishDeps): PublishStanding =>
    answers[answer.kind](answer, deps);

/**
 * Publish the stored draft of the menu the page is open on, and leave the screen standing at what came back
 *
 * @param deps What the publishing reaches, and where it says it stands
 */
export async function publishDraft(deps: PublishDeps): Promise<void> {
    deps.sent(deps.input.revision);
    deps.stand({ kind: 'sending' });
    const outcome = await deps.request.run(signal => deps.publishing.publish(signal, deps.input));
    settle(outcome, {
        done: (answer: PublishAnswer): void => deps.stand(answered(answer, deps)),
        failed: (failure: RequestFailure): void => deps.stand({ kind: 'failed', failure }),
    });
}
