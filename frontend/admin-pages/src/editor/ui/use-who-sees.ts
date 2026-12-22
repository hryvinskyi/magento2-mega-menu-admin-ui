/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Who sees a part with the rule the builder holds: asked of the server once the rule, the page or the store view has
 * stopped changing for a moment, so an admin picking values one by one does not send a question for each.
 *
 * Only the newest question counts: an answer for a rule or a page the admin has moved on from is dropped, never
 * drawn over the newer one.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { Timers } from '../application/autosave.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';

const UNANSWERED = 'Who sees the part could not be had.';

/** How long the rule must stay as it is before the server is asked. */
const ASK_AFTER_MS = 300;

/** Where the answer stands: not asked, on its way, answered, or failed. */
export type Seen =
    | { readonly kind: 'none' }
    | { readonly kind: 'asking' }
    | { readonly kind: 'seen'; readonly answer: WhoSeesAnswer }
    | { readonly kind: 'failed' };

interface Question {
    readonly rule: StoredValue;
    readonly storeId: number;
    readonly page: string;
}

interface Learned {
    readonly key: string;
    readonly seen: Seen;
}

/**
 * @param seeing The server's table of who sees a rule; nothing when the screen cannot ask.
 * @param question What to ask; nothing when there is nothing to ask about.
 */
export function useWhoSees(seeing: RuleSeeing | null, question: Question | null, timers: Timers, logger: Logger): Seen {
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNANSWERED, error)), [logger]);
    const [learned, setLearned] = useState<Learned | null>(null);
    const key = question === null ? '' : JSON.stringify([question.rule, question.storeId, question.page]);
    const asked = useRef(question);
    asked.current = question;

    useEffect(() => {
        const now = asked.current;
        if (now === null || seeing === null) {
            return undefined;
        }
        const settled = (seen: Seen): void => setLearned({ key, seen });
        const stop = timers.after(ASK_AFTER_MS, () => {
            void request.run((signal) => seeing.whoSees(now.rule, now.storeId, now.page, signal)).then((outcome) =>
                settle(outcome, {
                    done: (answer) => settled({ kind: 'seen', answer }),
                    failed: () => settled({ kind: 'failed' }),
                }));
        });

        return (): void => {
            stop();
            request.cancel();
        };
    }, [key, seeing, timers, request]);

    if (question === null || seeing === null) {
        return { kind: 'none' };
    }

    return learned !== null && learned.key === key ? learned.seen : { kind: 'asking' };
}
