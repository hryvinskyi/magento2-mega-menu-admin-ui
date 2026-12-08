/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the screen of one category group to what the server says about it: the subcategories it considers, read for
 * the store view the screen is looking at, and the links it becomes when a person asks for them.
 *
 * Both go through a latest request of their own, so an answer about a group nobody is looking at any more can never
 * reach the screen, and leaving the part gives up whatever is in flight. The subcategories are read again when the
 * draft is saved, because the server reads the saved draft: a subcategory left out a moment ago is shown as left out
 * once the saving has landed.
 *
 * Turning the group into links is asked about first and only then sent, because it cannot be undone by itself. Why a
 * request failed goes to the logger; the person reads the screen's own words.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { GroupConverting, GroupEntry, GroupViewing } from '../application/ports.ts';
import type { NewPart } from '../domain/category-group.ts';

const UNREAD = 'The subcategories of a category group could not be read.';
const UNTURNED = 'The links a category group becomes could not be worked out.';

/** What the screen of a category group reaches: the two endpoints, the store view it reads for, and the draft. */
export interface GroupPorts {
    readonly viewing: GroupViewing;
    /** Works out the links the group becomes; null when the admin may not change the menu. */
    readonly converting: GroupConverting | null;
    /** The store view the screen is looking at, whose catalogue decides the list; null when there is none. */
    readonly storeId: number | null;
    /** What that store view is called, which the question before the conversion names. */
    readonly storeName: string;
    /** The draft's own counter as the server last accepted it: what is read is that draft. */
    readonly saved: number;
    readonly logger: Logger;
}

interface Sights {
    /** The subcategories are being read. */
    reading: Record<never, never>;
    read: { readonly entries: readonly GroupEntry[] };
    /** They could not be read. */
    failed: Record<never, never>;
}

export type SightKind = keyof Sights;

export type Sight<K extends SightKind = SightKind> = { [P in K]: { readonly kind: P } & Sights[P] }[K];

/** What a person can do on the screen of a category group. */
export interface GroupActions {
    /** Asks whether the group should become links of its own. */
    ask(): void;
    /** Keeps the group as it is. */
    keep(): void;
    /** Works out the links and puts them in the group's place. */
    turn(): void;
}

export interface GroupControls {
    readonly sight: Sight;
    /** Whether the question before the conversion is on the screen. */
    readonly asking: boolean;
    /** Whether the links are being worked out. */
    readonly turning: boolean;
    /** Whether the last asking for the links failed. */
    readonly unturned: boolean;
    readonly actions: GroupActions;
}

export function useCategoryGroup(
    partId: string,
    ports: GroupPorts,
    turned: (part: NewPart) => void
): GroupControls {
    const { viewing, converting, storeId, saved, logger } = ports;
    const [sight, setSight] = useState<Sight>({ kind: 'reading' });
    const [asking, setAsking] = useState(false);
    const [turning, setTurning] = useState(false);
    const [unturned, setUnturned] = useState(false);
    const reading = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNREAD, error)),
        [logger]
    );
    const working = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNTURNED, error)),
        [logger]
    );
    useEffect(() => {
        if (storeId === null) {
            return;
        }
        setSight({ kind: 'reading' });
        void reading
            .run((signal) => viewing.read(partId, storeId, signal))
            .then((outcome) => settle(outcome, {
                done: (entries) => setSight({ kind: 'read', entries }),
                failed: () => setSight({ kind: 'failed' }),
            }));
    }, [partId, storeId, saved, viewing, reading]);
    useEffect(() => (): void => {
        reading.cancel();
        working.cancel();
    }, [reading, working]);

    const actions = useMemo((): GroupActions => ({
        ask: (): void => {
            setUnturned(false);
            setAsking(true);
        },
        keep: (): void => setAsking(false),
        turn: (): void => {
            if (converting === null || storeId === null) {
                return;
            }
            setTurning(true);
            setUnturned(false);
            void working
                .run((signal) => converting.linksOf(partId, storeId, signal))
                .then((outcome) => settle(outcome, {
                    done: (part) => {
                        setTurning(false);
                        setAsking(false);
                        turned(part);
                    },
                    failed: () => {
                        setTurning(false);
                        setUnturned(true);
                    },
                }));
        },
    }), [converting, partId, storeId, working, turned]);

    return { sight, asking, turning, unturned, actions };
}
