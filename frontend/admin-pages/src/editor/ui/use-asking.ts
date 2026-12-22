/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds asking for the draft to be published to the screen: the request that stands on it, the one call that leaves or
 * takes one back, and what the screen says of both.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger, type Tone } from '@hryvinskyi/admin-ui';
import type { AskedPublish } from '../../shared/domain/publication.ts';
import type { PublishAsking } from '../application/ports.ts';

const UNASKED = 'The request to publish could not be changed.';

/** What came of the last asking, and how the screen says it; the request that stands is said when nothing did. */
const SAID = {
    asked: { tone: 'info', key: 'editor.publish.asked', names: true },
    left: { tone: 'success', key: 'editor.publish.askedNow' },
    already: { tone: 'info', key: 'editor.publish.askedAlready', names: true },
    nothingToPublish: { tone: 'info', key: 'editor.publish.nothingToPublish' },
    takenBack: { tone: 'success', key: 'editor.publish.takenBack' },
    askFailed: { tone: 'error', key: 'editor.publish.askFailed' },
    takeBackFailed: { tone: 'error', key: 'editor.publish.takeBackFailed' },
} as const satisfies Readonly<Record<string, {
    readonly tone: Tone;
    readonly key: string;
    /** Whether the sentence names who asked and when. */
    readonly names?: boolean;
}>>;

export interface Asking {
    /** What the screen says of the asking; null when there is nothing to say or the person put it away. */
    readonly says: { readonly tone: Tone; readonly key: string; readonly args: readonly string[] } | null;
    readonly busy: boolean;
    /** Leaves the request on the stored draft; null for an admin who does not ask. */
    readonly ask: (() => void) | null;
    /** Takes back the request this admin left; null when none of theirs stands. */
    readonly takeBack: (() => void) | null;
    readonly dismiss: () => void;
}

export function useAsking(
    port: PublishAsking | null,
    asked: AskedPublish | null,
    stands: (asked: AskedPublish | null) => void,
    logger: Logger
): Asking {
    const [last, say] = useState<keyof typeof SAID | 'nothing'>('asked');
    const [busy, setBusy] = useState(false);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNASKED, error)), [logger]);
    useEffect(() => (): void => request.cancel(), [request]);

    const send = <T>(call: (signal: AbortSignal) => Promise<T>, done: (answer: T) => void, failed: keyof typeof SAID): void => {
        setBusy(true);
        void request.run(call).then((outcome) => settle(outcome, {
            done(answer) {
                setBusy(false);
                done(answer);
            },
            failed() {
                setBusy(false);
                say(failed);
            },
        }));
    };
    const about: { readonly tone: Tone; readonly key: string; readonly names?: boolean } | null =
        last === 'nothing' || (last === 'asked' && asked === null) ? null : SAID[last];

    return {
        says: about && { tone: about.tone, key: about.key, args: about.names && asked ? [asked.by, asked.on.date] : [] },
        busy,
        ask: port && ((): void => send((signal) => port.askPublish(signal), (answer) => {
            if (answer.kind !== 'nothingToPublish') {
                stands(answer.asked);
            }
            say(answer.kind);
        }, 'askFailed')),
        takeBack: port && asked?.mine ? (): void => send((signal) => port.takeBack(signal), (left) => {
            stands(left);
            say('takenBack');
        }, 'takeBackFailed') : null,
        dismiss: () => say('nothing'),
    };
}
