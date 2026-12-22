/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the question "which group would see this part" to the screen: asked once for a rule on a page in a store view,
 * on the store's day, and answered with the group to look as, or with nothing when the server cannot say.
 *
 * What was learned belongs to the question it answered, so a rule, a page, a store view or a day that changed since
 * leaves no answer standing for the new one while its own is on the way.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import { offerFor, type OfferAsk, type RuleSeeing } from '../application/view-as.ts';
import type { ViewAsOffer } from '../domain/view-as-offer.ts';

const UNANSWERED = 'Who sees the part could not be had.';

interface Learned {
    readonly question: string;
    readonly offer: ViewAsOffer | null;
}

/**
 * The group to look as; nothing while the answer is on the way, when there is nothing to ask, or when nobody sees the
 * part.
 *
 * @param ask What to ask; nothing when there is nothing to ask about.
 * @param seeing The server's table of who sees a rule; nothing when the screen cannot ask.
 */
export function useViewAsOffer(ask: OfferAsk | null, seeing: RuleSeeing | null, logger: Logger): ViewAsOffer | null {
    const [learned, setLearned] = useState<Learned | null>(null);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNANSWERED, error)), [logger]);
    const rule = ask?.rule;
    const storeId = ask?.storeId;
    const page = ask?.page;
    const today = ask?.today;
    const question = JSON.stringify([rule, storeId, page, today]);

    useEffect(() => {
        if (rule === undefined || storeId === undefined || page === undefined || today === undefined || seeing === null) {
            return undefined;
        }
        void offerFor(seeing, request, { rule, storeId, page, today }).then((offer) => setLearned({ question, offer }));

        return (): void => request.cancel();
    }, [rule, storeId, page, today, question, seeing, request]);

    return learned !== null && learned.question === question ? learned.offer : null;
}
