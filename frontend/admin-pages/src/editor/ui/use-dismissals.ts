/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useState } from 'preact/hooks';

export interface Dismissals {
    /** What a message is said of; nothing once the person put that message away. */
    kept<T>(said: T): T | null;
    dismiss(said: unknown): void;
    /** Says it again, for a person who asked for something it stands in the way of. */
    again(said: unknown): void;
}

/** The messages the person put away, by what each was said of: the same thing said anew is a new message. */
export function useDismissals(): Dismissals {
    const [gone, set] = useState<readonly unknown[]>([]);

    return {
        kept: (said) => (gone.includes(said) ? null : said),
        dismiss: (said) => set((all) => [...all, said]),
        again: (said) => set((all) => all.filter((one) => one !== said)),
    };
}
