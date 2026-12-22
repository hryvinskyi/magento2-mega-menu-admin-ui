/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * "Who sees it" in the rule drawer: for the rule as it stands in the builder, which customer group sees the part on
 * which stretch of days, as the server answers it, and the sentences under the table.
 *
 * A rule that looks at the page is answered for one kind of page at a time, chosen above the table and starting at
 * the page the preview looks at; a rule that does not look at the page needs no choice. A rule where nothing counts is
 * no rule, and the server is not asked about it.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { Icon, SelectInput, useKit, usePage, worded, type Logger } from '@hryvinskyi/admin-ui';
import type { PreviewPage } from '../adapters/editor-document.ts';
import type { Timers } from '../application/autosave.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import { hasCompleteCondition, looksAtPage, readRule, type RuleVocabulary } from '../domain/display-rule.ts';
import type { StoredValue } from '../domain/stored-values.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import { dayWords } from '../../shared/day-words.ts';
import { footOf, isGuests, tableColumns } from '../domain/who-sees.ts';
import { useWhoSees } from './use-who-sees.ts';

export interface WhoSeesItProps {
    /** The rule as it stands in the builder; nothing for no rule. */
    readonly rule: StoredValue | null;
    readonly vocabulary: RuleVocabulary;
    /** The server's table of who sees a rule; nothing when the screen cannot ask. */
    readonly seeing: RuleSeeing | null;
    /** The kinds of page a rule that looks at the page is answered for. */
    readonly pages: readonly PreviewPage[];
    /** The kind of page to answer for first: the one the preview looks at. */
    readonly startPage: string;
    /** The store view asked about; nothing when the menu shows in none. */
    readonly storeId: number | null;
    /** The store's today, `YYYY-MM-DD`. */
    readonly today: string;
    readonly timers: Timers;
    readonly logger: Logger;
}

interface TableProps {
    readonly answer: WhoSeesAnswer;
    readonly today: string;
    readonly day: (day: string) => string;
}

function WhoSeesTable({ answer, today, day }: TableProps): JSX.Element {
    const { translator } = usePage();
    const { t } = translator;
    const columns = tableColumns(answer.stretches, today, day).map((column) => ({
        label: worded(translator, column.label),
        today: column.today,
    }));

    return (
        <table role="table" class="mega-menu-who" aria-label={t('editor.rule.who.title')} style={{ '--days': columns.length }}>
            <thead>
                <tr>
                    <th scope="col">{t('editor.rule.who.group')}</th>
                    {columns.map((column) => (
                        <th key={column.label} scope="col" class={column.today ? 'mega-menu-who__today' : undefined}>
                            {column.label}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {answer.rows.map((row) => {
                    const group = isGuests(row.groupId) ? t('editor.rule.who.guests', row.name) : row.name;

                    return (
                        <tr key={row.groupId}>
                            <th scope="row">{group}</th>
                            {columns.map((column, index) => {
                                const shown = row.shown[index] === true;

                                return (
                                    <td
                                        key={column.label}
                                        class={column.today ? 'mega-menu-who__today' : undefined}
                                        aria-label={t(shown ? 'editor.rule.who.shownCell' : 'editor.rule.who.hiddenCell', group, column.label)}
                                    >
                                        <Icon
                                            name={shown ? 'check_circle' : 'remove'}
                                            filled={shown}
                                            size={18}
                                            class={shown ? 'mega-menu-who__shown' : 'mega-menu-who__hidden'}
                                        />
                                    </td>
                                );
                            })}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

export function WhoSeesIt(props: WhoSeesItProps): JSX.Element {
    const { rule, vocabulary, storeId, today } = props;
    const { translator } = usePage();
    const { t } = translator;
    const { locale } = useKit();
    const [page, setPage] = useState(props.startPage);
    const read = readRule(rule ?? undefined);
    const counts = read !== null && hasCompleteCondition(read);
    const aboutPage = read !== null && looksAtPage(read, vocabulary);
    const seen = useWhoSees(
        props.seeing,
        counts && rule !== null && storeId !== null ? { rule, storeId, page } : null,
        props.timers,
        props.logger
    );
    const day = dayWords(locale, today);
    const foot = counts ? (seen.kind === 'seen' ? footOf(seen.answer, aboutPage, today, day) : []) : footOf(null, aboutPage, today, day);

    return (
        <section class="hui-panel">
            <div class="hui-panel__head">
                <Icon name="groups" size={18} class="hui-panel__icon" />
                <h3 class="hui-panel__title">{t('editor.rule.who.title')}</h3>
                {aboutPage && (
                    <SelectInput
                        value={page}
                        options={props.pages.map((one) => ({ value: one.value, label: one.label }))}
                        onChange={setPage}
                        width="auto"
                        compact
                        label={t('editor.rule.who.page')}
                    />
                )}
            </div>
            <div role="status" class="mega-menu-who__results">
                {seen.kind === 'asking' ? <p class="mega-menu-who__note">{t('editor.rule.who.loading')}</p> : null}
                {seen.kind === 'failed' ? <p class="mega-menu-who__note">{t('editor.rule.who.failed')}</p> : null}
                {seen.kind === 'seen' ? <WhoSeesTable answer={seen.answer} today={today} day={day} /> : null}
                {foot.length === 0 ? null : (
                    <p class="mega-menu-who__foot">{foot.map((sentence) => worded(translator, sentence)).join(' ')}</p>
                )}
            </div>
        </section>
    );
}
