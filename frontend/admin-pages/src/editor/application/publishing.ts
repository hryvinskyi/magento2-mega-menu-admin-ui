/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Making the menu live, as the screen holds it: where the publishing stands, and the one request that moves it on.
 *
 * Publishing carries nothing of the screen. What goes live is the draft the shop has stored, which is why the screen
 * offers it only while the draft on the screen is that one — the person saves first, and so sees what they published.
 *
 * Each answer is a standing of its own, because each says something different to the person: it is live and which
 * version it became, the engine published nothing because the draft does not differ from what is live, or the request
 * itself failed. The first two are answers of the engine and the third is a failure; none of them reads as another.
 */
import { settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import type { MenuPublishing, PublishAnswer } from './ports.ts';

interface PublishStandings {
    /** Nothing has been published or refused since the screen opened. */
    fresh: Record<never, never>;
    /** A publish is on its way. */
    sending: Record<never, never>;
    /** The draft is live: the number the new version got, and the moment it landed. */
    published: { readonly version: number; readonly at: number };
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
    /** The one request of the publishing, so an asking cannot be answered by the one before it. */
    readonly request: LatestRequest;
    /** The moment it is now, for the line that says when the version went live. */
    readonly now: () => number;
    readonly stand: (standing: PublishStanding) => void;
}

/** What each answer of the engine leaves the screen standing at. */
const answers: {
    readonly [K in PublishAnswer['kind']]: (answer: PublishAnswer<K>, now: () => number) => PublishStanding;
} = {
    published: (answer, now) => ({ kind: 'published', version: answer.version, at: now() }),
    nothingToPublish: () => ({ kind: 'nothingToPublish' }),
};

const answered = <K extends PublishAnswer['kind']>(answer: PublishAnswer<K>, now: () => number): PublishStanding =>
    answers[answer.kind](answer, now);

/**
 * Publish the stored draft of the menu the page is open on, and leave the screen standing at what came back
 *
 * @param deps What the publishing reaches, and where it says it stands
 */
export async function publishDraft(deps: PublishDeps): Promise<void> {
    deps.stand({ kind: 'sending' });
    const outcome = await deps.request.run((signal: AbortSignal) => deps.publishing.publish(signal));
    settle(outcome, {
        done: (answer: PublishAnswer): void => deps.stand(answered(answer, deps.now)),
        failed: (failure: RequestFailure): void => deps.stand({ kind: 'failed', failure }),
    });
}
