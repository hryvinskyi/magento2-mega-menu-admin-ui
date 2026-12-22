/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * "Who sees it" read for the drawer: the server's table of who sees a part with a rule, its columns named by the
 * stretches of days they stand for, and the sentences under it.
 *
 * The server cuts the days where the rule cuts them, and its first stretch starts on the store's today; the column
 * that holds today is marked when there is more than one, because only then does the day change the answer. A group
 * that sees the part on any stretch is a group that sees it.
 */
import { phrase, type Phrase } from '@hryvinskyi/admin-ui';
import type { Stretch, WhoSeesAnswer } from './view-as-offer.ts';

/** The customer group of a visitor who has not signed in. */
const GUESTS = 0;

/** One column of the table: the stretch it stands for, as a sentence, and whether today falls in it. */
export interface TableColumn {
    readonly label: Phrase;
    readonly today: boolean;
}

/** Whether a row is the group of visitors who have not signed in, which the table names as guests. */
export const isGuests = (groupId: number): boolean => groupId === GUESTS;

const holds = (stretch: Stretch, day: string): boolean =>
    stretch.from <= day && (stretch.to === null || day <= stretch.to);

function columnLabel(stretch: Stretch, index: number, count: number, day: (day: string) => string): Phrase {
    if (count === 1) {
        return phrase('editor.rule.who.anyDay');
    }
    if (index === 0 && stretch.to !== null) {
        return phrase('editor.rule.who.until', day(stretch.to));
    }
    if (stretch.to === null) {
        return phrase('editor.rule.who.from', day(stretch.from));
    }

    return stretch.from === stretch.to
        ? phrase('editor.rule.who.day', day(stretch.from))
        : phrase('editor.rule.who.between', day(stretch.from), day(stretch.to));
}

/**
 * The columns of the table, one for each stretch of days.
 *
 * @param today The store's today, `YYYY-MM-DD`.
 * @param day A day as a person reads it.
 */
export function tableColumns(stretches: readonly Stretch[], today: string, day: (day: string) => string): readonly TableColumn[] {
    return stretches.map((stretch, index) => ({
        label: columnLabel(stretch, index, stretches.length, day),
        today: stretches.length > 1 && holds(stretch, today),
    }));
}

/**
 * The sentences under the table.
 *
 * @param answer The server's table; nothing when nothing in the rule counts.
 * @param aboutPage Whether the rule looks at the page.
 * @param today The store's today, `YYYY-MM-DD`.
 * @param day A day as a person reads it.
 */
export function footOf(answer: WhoSeesAnswer | null, aboutPage: boolean, today: string, day: (day: string) => string): readonly Phrase[] {
    const known = phrase('editor.rule.who.known');
    if (answer === null) {
        return [phrase('editor.rule.who.noRule'), known];
    }
    const seeing = answer.rows.filter((row) => row.shown.some((shown) => shown)).length;
    if (seeing === 0) {
        return [phrase(aboutPage ? 'editor.rule.who.nobodyOnPage' : 'editor.rule.who.nobody'), known];
    }

    return [
        phrase('editor.rule.who.seen', seeing, answer.rows.length),
        ...(answer.stretches.length > 1 ? [phrase('editor.rule.who.today', day(today))] : []),
        ...(aboutPage ? [phrase('editor.rule.who.choosePage')] : []),
        known,
    ];
}
