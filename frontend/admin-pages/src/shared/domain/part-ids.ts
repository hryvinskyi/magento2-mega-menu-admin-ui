/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The identifiers the editor mints for the parts a person adds: `p`, the mark of the reading the menu came with, and a
 * number, which the stored form accepts as it accepts any name of up to 40 letters, digits, `_` and `-`.
 *
 * A part's identifier is how a display rule, a campaign's change and the difference between two versions address it,
 * so an identifier the editor minted is never given to a second part of the menu, in whichever version that part is:
 *
 * - **the mark keeps two readings apart.** A campaign lies over a regular menu that goes on changing, and neither sees
 *   the parts the other was given; two parts added in two readings differ by their marks. The mark comes from
 *   outside, because only what is random can differ from a mark nobody here has seen;
 * - **the number keeps the parts of one reading apart.** It starts above every number the mark already has in the menu
 *   and only ever rises, so an identifier taken out of the menu is not given again either.
 */

/** What the next identifier is minted from. */
export interface NextId {
    /** What sets this reading's identifiers apart from every other's; always of one length, so a number cannot run into it. */
    readonly mark: string;
    readonly number: number;
}

const NUMBER = /^[1-9][0-9]*$/;

const beginning = (mark: string): string => `p${mark}`;

/** The identifier the part minted at `next` gets. */
export const mintedId = (next: NextId): string => `${beginning(next.mark)}${next.number}`;

/** What the identifier after the one minted at `next` is minted from. */
export const following = (next: NextId): NextId => ({ ...next, number: next.number + 1 });

/** What to mint from under `mark`: above every identifier among `ids` that was minted under it. */
export function nextIdAbove(ids: Iterable<string>, mark: string): NextId {
    let highest = 0;
    for (const id of ids) {
        const digits = id.startsWith(beginning(mark)) ? id.slice(beginning(mark).length) : '';
        if (NUMBER.test(digits)) {
            highest = Math.max(highest, Number(digits));
        }
    }

    return { mark, number: highest + 1 };
}
