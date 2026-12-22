/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the pane of a part says when the preview left the part out: that its rule is not met for the group looked at
 * today, or on the day looked at, and a way to look as the first group the rule is met for.
 *
 * Which group that is, is the server's to say — it is asked for the part's own rule on the page looked at, and the
 * offer appears when the answer does. A part with no rule of its own, a screen that cannot ask, or an answer that
 * names nobody leaves the sentence alone and offers nothing.
 */
import type { JSX } from 'preact';
import { Button, Notice, useKit, usePage, type Logger } from '@hryvinskyi/admin-ui';
import type { CustomerGroup } from '../adapters/editor-document.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import { isObject } from '../domain/field-values.ts';
import type { Part } from '../domain/tree.ts';
import { dayLooked, type ViewAs } from '../domain/view-as.ts';
import { dayWords } from '../../shared/day-words.ts';
import { useViewAsOffer } from './use-view-as-offer.ts';

export interface HiddenNoticeProps {
    readonly part: Part;
    /** Whether the render of the preview left the part out. */
    readonly hidden: boolean;
    readonly view: ViewAs;
    /** The store's today, `YYYY-MM-DD`. */
    readonly today: string;
    readonly groups: readonly CustomerGroup[];
    /** The store view looked at; nothing when the shop has no preview. */
    readonly storeId: number | null;
    /** The server's table of who sees a rule; nothing when the screen cannot ask. */
    readonly seeing: RuleSeeing | null;
    /** Looks as this group, on this day or on the store's own today. */
    readonly onViewAs: (groupId: number, day: string | null) => void;
    readonly logger: Logger;
}

export function HiddenNotice(props: HiddenNoticeProps): JSX.Element | null {
    const { part, view, today, groups, storeId } = props;
    const { t } = usePage().translator;
    const { locale } = useKit();
    const rule = part.values['cond'];
    const ask = props.hidden && storeId !== null && isObject(rule) ? { rule, storeId, page: view.page, today } : null;
    const offer = useViewAsOffer(ask, props.seeing, props.logger);
    if (!props.hidden) {
        return null;
    }
    const group = groups.find((one) => one.id === view.groupId)?.code ?? String(view.groupId);
    const day = dayLooked(view, today);
    const written = dayWords(locale, today);

    return (
        <Notice tone="warning" icon="visibility_off">
            {day === today
                ? t('editor.rule.hiddenToday', group)
                : t('editor.rule.hiddenOn', group, written(day))}
            {offer === null ? null : (
                <>{' '}
                    <Button variant="link" onClick={() => props.onViewAs(offer.groupId, offer.day)}>
                        {offer.day === null
                            ? t('editor.rule.viewAs', offer.name)
                            : t('editor.rule.viewAsOn', offer.name, written(offer.day))}
                    </Button>
                </>
            )}
        </Notice>
    );
}
