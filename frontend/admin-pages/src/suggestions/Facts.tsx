/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { LinkButton, Panel, useKit, usePage } from '@hryvinskyi/admin-ui';
import { modelState, type Provider, type Review } from './domain/review.ts';
import { momentOf } from './format.ts';

function Models({ provider, askedAt, calls }: { provider: Provider; askedAt: string | null; calls: string | null }) {
    const { t, tn } = usePage().translator;
    const { model, budget, spent, share, unpriced } = provider;
    return <Panel title={t('suggest.ai')} icon="auto_awesome">
        <dl>
            <dt>{t('suggest.model')}</dt><dd>{model || t('suggest.defaultModel')}</dd>
            <dt>{t('suggest.last')}</dt><dd>{askedAt ?? t('suggest.notYet')}</dd>
            {spent && <><dt>{t('suggest.month')}</dt><dd>{budget ? t('suggest.ofBudget', spent, budget) : spent}</dd></>}
        </dl>
        {share !== null && <span class="mms-meter" aria-hidden="true" data-mm-spent={share}>
            <span style={{ width: share * 100 + '%' }} /></span>}
        {unpriced > 0 && <small>{tn('suggest.unpriced', unpriced)}</small>}
        <small>{t('suggest.privacy')}</small>
        {calls && <LinkButton href={calls} variant="link" forward>{t('suggest.calls')}</LinkButton>}
    </Panel>;
}

/** What happens to an answer, and what the suggestions are made from. */
export function Facts({ review, zone, calls }: { review: Review | null; zone: string; calls: string | null }) {
    const { t, n } = usePage().translator;
    const { locale } = useKit();
    const state = review && modelState(review);
    return <>
        <Panel title={t('suggest.rules')} icon="rule">
            {['draft', 'one', 'version'].map(key => <div key={key} class="mms-rule">
                <strong>{t('suggest.' + key)}</strong><span>{t('suggest.' + key + 'Note')}</span>
            </div>)}
        </Panel>
        <Panel title={t('suggest.shop')} icon="query_stats">
            <span>{t('suggest.sources')}</span>
            {review?.signals.from && <dl>
                {(['terms', 'searches', 'clicks', 'categories'] satisfies (keyof Review['signals'])[]).map(key =>
                    <><dt>{t('suggest.' + key)}</dt><dd>{n(review.signals[key])}</dd></>)}
            </dl>}
        </Panel>
        {review && (state === 'on' || state === 'spent') &&
            <Models provider={review.provider} askedAt={momentOf(review.askedAt, locale, zone)} calls={calls} />}
    </>;
}
