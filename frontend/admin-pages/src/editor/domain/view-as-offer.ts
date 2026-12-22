/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Which customer group a person is offered to look as when a part is left out of the preview: the server's table of
 * who sees a part, read for the first group that does.
 *
 * Whether a rule holds is the server's to say; this only reads the table it answered. The groups come in the server's
 * order, so "first" is the order the shop lists its customer groups in.
 */

/** A stretch of days on which the table's answers do not change; open-ended when it has no last day. */
export interface Stretch {
    readonly from: string;
    readonly to: string | null;
}

/** What the server answers to who sees a rule on one kind of page: one answer per group for each stretch of days. */
export interface WhoSeesAnswer {
    readonly stretches: readonly Stretch[];
    readonly rows: readonly {
        readonly groupId: number;
        readonly name: string;
        readonly shown: readonly boolean[];
    }[];
}

/** The group to look as, and the day to look on; nothing for the store's own today. */
export interface ViewAsOffer {
    readonly groupId: number;
    readonly name: string;
    readonly day: string | null;
}

const holdsToday = (stretch: Stretch, today: string): boolean =>
    stretch.from <= today && (stretch.to === null || today <= stretch.to);

/** The first group that sees the part, on the first stretch of days it does; nothing when no group ever does. */
export function firstSeeing(answer: WhoSeesAnswer, today: string): ViewAsOffer | null {
    for (const row of answer.rows) {
        const index = row.shown.findIndex((shown) => shown);
        const stretch = answer.stretches[index];
        if (index === -1 || stretch === undefined) {
            continue;
        }

        return { groupId: row.groupId, name: row.name, day: holdsToday(stretch, today) ? null : stretch.from };
    }

    return null;
}
