/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the screen asks the server so the preview can be drawn for a visit other than the start, and so a part left
 * out of it can say who would see it.
 *
 * The start needs no question: the page's document carries its address. Every other visit is signed by the server,
 * because the signature needs the installation's key, so the screen asks once for each visit it is shown — and only the
 * newest question counts, so an answer that arrives after the visit was changed again is dropped rather than drawn.
 *
 * What a question that failed, or that the server had nothing to answer to, comes to is nothing: the preview stays as
 * it is drawn. A failure is reported to whoever holds the request; nothing here tells the person.
 */
import type { LatestRequest } from '@hryvinskyi/admin-ui';
import type { StoredValue } from '../domain/stored-values.ts';
import { firstSeeing, type ViewAsOffer, type WhoSeesAnswer } from '../domain/view-as-offer.ts';

/** What the server is asked to sign an address for: one visit to one store view, the day in full. */
export interface AddressAsk {
    readonly storeId: number;
    readonly groupId: number;
    /** `YYYY-MM-DD`. */
    readonly day: string;
    /** The value of one of the pages the document lists. */
    readonly page: string;
}

export interface PreviewAddressing {
    /** The signed address of the preview of the saved draft for the visit; nothing when the server has none. */
    addressOf(ask: AddressAsk, signal: AbortSignal): Promise<string | null>;
}

export interface RuleSeeing {
    /** Who sees a part with this rule, group by group and stretch of days by stretch, on one kind of page. */
    whoSees(rule: StoredValue, storeId: number, page: string, signal: AbortSignal): Promise<WhoSeesAnswer>;
}

/** An address the server signed, and the visit it was asked for. */
export interface Viewed {
    readonly key: string;
    readonly address: string;
}

/**
 * The address of one visit; nothing when the server has none, when the question failed, or when the visit was
 * changed again before the answer came.
 */
export async function viewedAddress(
    addressing: PreviewAddressing,
    request: LatestRequest,
    key: string,
    ask: AddressAsk
): Promise<Viewed | null> {
    const outcome = await request.run((signal) => addressing.addressOf(ask, signal));
    if (outcome.kind !== 'done' || outcome.value === null) {
        return null;
    }

    return { key, address: outcome.value };
}

/** What a part is asked about to find the group to look as: its rule, the page and the store view looked at, today. */
export interface OfferAsk {
    readonly rule: StoredValue;
    readonly storeId: number;
    readonly page: string;
    /** The store's today, `YYYY-MM-DD`. */
    readonly today: string;
}

/** The group to look as to see the part; nothing when no group does, or the server could not say. */
export async function offerFor(seeing: RuleSeeing, request: LatestRequest, ask: OfferAsk): Promise<ViewAsOffer | null> {
    const outcome = await request.run((signal) => seeing.whoSees(ask.rule, ask.storeId, ask.page, signal));

    return outcome.kind === 'done' ? firstSeeing(outcome.value, ask.today) : null;
}
