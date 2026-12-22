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
 * Why a request failed goes to the logger. The person reads the screen's own words.
 */
import { useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { GroupConverting, GroupEntry, GroupViewing } from '../application/ports.ts';
import type { NewPart } from '../domain/part-shape.ts';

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
    /** Works out the links and puts them in the group's place. */
    turn(): void;
}

export interface GroupControls {
    readonly sight: Sight;
    /** Whether the links are being worked out. */
    readonly turning: boolean;
    /** Whether the last asking for the links failed. */
    readonly unturned: boolean;
    readonly actions: GroupActions;
}

/** Retain the last catalogue exclusions while a group has unsaved edits. */
export function useGroupSight(partId: string, ports: GroupPorts | null): Sight {
    const [sight, setSight] = useState<Sight>({ kind: 'reading' });
    const { viewing, storeId, saved, logger } = ports ?? {};
    useEffect(() => {
        if (storeId == null || !viewing || !logger) {
            return;
        }
        const reading = createLatestRequest((error) => logger.error(UNREAD, error));
        void reading
            .run((signal) => viewing.read(partId, storeId, signal))
            .then((outcome) => settle(outcome, {
                done: (entries) => setSight({ kind: 'read', entries }),
                failed: () => setSight({ kind: 'failed' }),
            }));

        return () => reading.cancel();
    }, [partId, storeId, saved, viewing, logger]);

    return sight;
}

export function useCategoryGroup(
    partId: string,
    ports: GroupPorts,
    turned: (part: NewPart) => void
): GroupControls {
    const { converting, storeId, logger } = ports;
    const sight = useGroupSight(partId, ports);
    const [turning, setTurning] = useState(false);
    const [unturned, setUnturned] = useState(false);
    const working = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNTURNED, error)),
        [logger]
    );
    useEffect(() => () => working.cancel(), [working]);

    const actions = useMemo((): GroupActions => ({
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
                        turned(part);
                    },
                    failed: () => {
                        setTurning(false);
                        setUnturned(true);
                    },
                }));
        },
    }), [converting, partId, storeId, working, turned]);

    return { sight, turning, unturned, actions };
}
