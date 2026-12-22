/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the visit the preview is drawn for to the screen: the choice a person makes above the preview, the address
 * the server signs for it, and the parts the render of that visit left out.
 *
 * The start of the visit is the page's own and needs no question; every other visit is asked of the server once, for
 * the store view looked at. Only an answer for the entire visit can supply its address.
 *
 * The parts the render left out are what the frame of the last drawing said, and they are cleared when the visit is
 * changed, since they were left out for another one.
 *
 * Each store view lists the pages of its own shop, so the pages offered are the store view's looked at, and a visit
 * on a page that store view does not list is on the home page, whatever was chosen before.
 */
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import type { FromThePreview } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { pagesIn, type EditorFacts, type PreviewPage } from '../adapters/editor-document.ts';
import { viewedAddress, type PreviewAddressing, type Viewed } from '../application/view-as.ts';
import { originOf } from '../application/preview-messages.ts';
import {
    dayLooked,
    differsFromStart,
    onOfferedPage,
    startingView,
    viewKey,
    withDay,
    type ViewAs,
} from '../domain/view-as.ts';

const UNSIGNED = 'The address of the preview for this visit could not be had.';

/** What of the document the visit is chosen from. */
export type ViewAsFacts = Pick<EditorFacts, 'defaultCustomerGroup' | 'pages' | 'stores'>;

export interface ViewAsActions {
    chooseGroup(groupId: number): void;
    choosePage(page: string): void;
    /** A day as it was typed; anything but a whole day changes nothing. */
    chooseDay(typed: string): void;
    /** Looks as the start again. */
    reset(): void;
    /** Looks as this group, on this day or on the store's own today. */
    lookAs(groupId: number, day: string | null): void;
}

export interface ViewAsControls {
    readonly view: ViewAs;
    /** The pages a visit can open in the store view looked at. */
    readonly pages: readonly PreviewPage[];
    /** The date it is in the store view looked at, `YYYY-MM-DD`. */
    readonly today: string;
    /** Whether the visit is another one than the start. */
    readonly differs: boolean;
    /** The address the server signed for the visit; nothing for the start, which the document's own address draws. */
    readonly viewed: Viewed | null;
    readonly signing: boolean;
    readonly retry: (() => void) | undefined;
    /** The parts the frame's render left out. */
    readonly hidden: readonly string[];
    readonly actions: ViewAsActions;
    /** The preview said something; this keeps what is about the parts it left out. */
    heard(saying: FromThePreview): void;
}

export function useViewAs(
    facts: ViewAsFacts,
    storeId: number | null,
    addressing: PreviewAddressing | null,
    logger: Logger,
    firstDay: string | null = null,
    version?: number
): ViewAsControls {
    const { defaultCustomerGroup, pages, stores } = facts;
    const start = useMemo(() => startingView(defaultCustomerGroup), [defaultCustomerGroup]);
    const [explicit, setChosen] = useState<ViewAs | null>(null);
    const chosen = useMemo(() => explicit ?? { ...start, day: firstDay }, [explicit, start, firstDay]);
    const [answered, setAnswered] = useState<Viewed | null>(null);
    const [attempt, retry] = useState(0);
    const [unsigned, setUnsigned] = useState<string | null>(null);
    const [hidden, setHidden] = useState<{ scope: string; parts: readonly string[] }>();
    const today = stores.find((store) => store.id === storeId)?.today ?? stores[0]?.today ?? '';
    const offered = useMemo(() => pagesIn(pages, storeId), [pages, storeId]);
    const view = useMemo(() => onOfferedPage(chosen, offered.map((page) => page.value)), [chosen, offered]);
    const differs = differsFromStart(view, start, today);
    const key = viewKey(storeId ?? 0, view, today);
    const scope = JSON.stringify([key, version]);
    const request = useMemo(() => createLatestRequest((error: unknown): void => logger.error(UNSIGNED, error)), [logger]);

    useEffect(() => {
        if (addressing === null || storeId === null || !differs) {
            return undefined;
        }
        let current = true;
        setUnsigned(null);
        setAnswered(null);
        void viewedAddress(addressing, request, key, {
            storeId,
            groupId: view.groupId,
            day: dayLooked(view, today),
            page: view.page,
        }).then((viewed) => {
            if (!current) return;
            if (viewed && originOf(viewed.address)) {
                setAnswered(viewed);
            } else {
                setUnsigned(key);
            }
        });

        return () => {
            current = false;
            request.cancel();
        };
    }, [addressing, request, storeId, differs, key, view, today, attempt]);

    const actions = useMemo((): ViewAsActions => {
        const change = (next: ViewAs): void => {
            setChosen(next);
            setHidden(undefined);
        };

        return {
            chooseGroup: (groupId) => change({ ...view, groupId }),
            choosePage: (page) => change({ ...view, page }),
            chooseDay: (typed) => change(withDay(view, typed, today)),
            reset: () => change(start),
            lookAs: (groupId, day) => change({ ...view, groupId, day }),
        };
    }, [view, today, start]);

    const heard = useCallback((saying: FromThePreview): void => {
        if (saying.type === 'partsHidden') {
            setHidden({ scope, parts: saying.partIds });
        }
    }, [scope]);

    return {
        view,
        pages: offered,
        today,
        differs,
        signing: differs && addressing !== null && storeId !== null && answered?.key !== key && unsigned !== key,
        retry: differs && unsigned === key ? () => retry(count => count + 1) : undefined,
        viewed: differs && answered?.key === key ? answered : null,
        hidden: hidden?.scope === scope ? hidden.parts : [],
        actions,
        heard,
    };
}
