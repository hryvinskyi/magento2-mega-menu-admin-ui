/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The versions of a menu as the editor speaks of them: the draft, the regular menu, a campaign laid over it from one
 * moment to another, and what is live now. Every moment arrives worded in the admin's locale, so the screen formats
 * no date of its own.
 */

/** A moment, with the words the admin reads it in. */
export interface WordedMoment {
    /** The moment itself, as an ISO 8601 text. */
    readonly at: string;
    /** Its day of the month and month, as `27 Nov`. */
    readonly date: string;
    /** Its day of the week, day and month, as `Fri 27 Nov`. */
    readonly day: string;
    /** Its time of day, as `09:12`. */
    readonly time: string;
}

/** What a version of a menu is: its draft, the regular menu, or a campaign laid over it for a while. */
export const VERSION_KINDS = ['draft', 'regular', 'campaign'] as const;

export type VersionKind = (typeof VERSION_KINDS)[number];

/** A version of a menu the editor can open. */
export interface MenuVersion {
    readonly id: number;
    readonly kind: VersionKind;
    readonly name: string;
    /** What changed in it and why, as the person who published or scheduled it wrote; empty for none. */
    readonly note: string;
    /** When a campaign takes over; null for any other version, and for a campaign not dated yet. */
    readonly startsAt: WordedMoment | null;
    /** When a campaign hands back; null for any other version, and for a campaign not dated yet. */
    readonly endsAt: WordedMoment | null;
    /** The revision a save of it must name. */
    readonly revision: number;
}

/** What is live now: the number of the version that shows it, since when, and who published it. */
export interface LiveVersion {
    /** Null for a version the engine numbers none. */
    readonly number: number | null;
    readonly liveFrom: WordedMoment;
    readonly savedBy: string;
}
