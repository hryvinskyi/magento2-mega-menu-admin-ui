/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The identifiers the editor mints for the parts a person adds: `p` and a number, which the stored form accepts as it
 * accepts any name of letters, digits, `_` and `-`.
 *
 * A part's identifier is how a display rule, a campaign's change and the difference between two versions address it,
 * so an identifier the editor minted is never given to a second part: the counter starts above every minted
 * identifier the draft already holds and only ever rises while the editor is open.
 */

/** An identifier of this shape was minted by the editor; its number is what the counter reads. */
const MINTED = /^p([1-9][0-9]*)$/;

/** The identifier the part minted at `counter` gets. */
export const mintedId = (counter: number): string => `p${counter}`;

/** The counter to mint from: above every minted identifier among `ids`. */
export function counterAbove(ids: Iterable<string>): number {
    let highest = 0;
    for (const id of ids) {
        const digits = MINTED.exec(id)?.[1];
        if (digits !== undefined) {
            highest = Math.max(highest, Number(digits));
        }
    }

    return highest + 1;
}
