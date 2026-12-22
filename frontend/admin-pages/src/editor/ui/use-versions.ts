/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { EditorFacts, LiveMenu } from '../adapters/editor-document.ts';
import { unsaved, type DraftOnScreen } from '../application/editor-state.ts';
import type { MenuVersion, WordedMoment } from '../domain/menu-versions.ts';
import { withHeadersTaken } from '../domain/placement.ts';

export function useVersions(facts: EditorFacts, onSelectionChange?: (store: number, version: number) => void) {
    const [versions, setVersions] = useState(facts.versions);
    const [opened, open] = useState(facts.version);
    const [pending, wait] = useState(facts.pending);
    const [stopped, setStopped] = useState(false);
    const [asked, setAsked] = useState(facts.asked);
    const [live, setLive] = useState<LiveMenu | null>(facts.live);
    const [publishedAt, setPublishedAt] = useState<WordedMoment | null>(null);
    // The page's document says who held each header when it opened; a publish of this screen has changed that since.
    const stores = useMemo(
        () => publishedAt === null || live === null ? facts.stores : withHeadersTaken(facts.stores, live.placement),
        [facts.stores, publishedAt, live]
    );
    const [selectedStore, lookAt] = useState(facts.selectedStore);
    const lookingAt = selectedStore ?? facts.menu.storeIds[0] ?? null;
    const [scheduled, setScheduled] = useState(false);

    const previous = useRef({ store: selectedStore, version: opened.id });
    useLayoutEffect(() => {
        if (selectedStore === null) return;
        if (previous.current.store === selectedStore && previous.current.version === opened.id) return;
        previous.current = { store: selectedStore, version: opened.id };
        onSelectionChange?.(selectedStore, opened.id);
    }, [onSelectionChange, selectedStore, opened.id]);

    function select(id: number) {
        const version = versions.find(one => one.id === id);
        if (!version || version.kind === 'regular') return;
        setScheduled(false);
        open(version);
    }

    function accept(saved: MenuVersion) {
        setVersions(all => all.some(one => one.id === saved.id)
            ? all.map(one => one.id === saved.id ? saved : one)
            : [...all, saved]);
        setScheduled(saved.startsAt !== null);
        open(saved);
    }

    /** A publish of the draft waits for this time; null once none does. */
    function setPending(at: WordedMoment | null) {
        wait(at);
        setStopped(false);
    }

    /** The publish that waited was cancelled, which the screen says. */
    function stopPending() {
        wait(null);
        setStopped(true);
    }

    return { opened, versions, select, accept, scheduled, setScheduled, pending, setPending, stopped, setStopped, stopPending,
        asked, setAsked, live, setLive, publishedAt, setPublishedAt, stores,
        selectedStore, lookingAt, lookAt };
}

export type Versions = ReturnType<typeof useVersions>;

export function useSwitch(draft: DraftOnScreen | null, save: (() => void) | null, versions: Versions) {
    const [target, set] = useState<number | null>(null);
    const dirty = draft !== null && unsaved(draft);
    const campaign = versions.opened.kind === 'campaign';
    const sending = draft?.standing.kind === 'sending';

    useEffect(() => {
        if (!dirty) return;
        const protect = (event: BeforeUnloadEvent) => {
            event.preventDefault();
            event.returnValue = true;
        };
        window.addEventListener('beforeunload', protect);
        return () => window.removeEventListener('beforeunload', protect);
    }, [dirty]);
    useEffect(() => {
        if (target === null || campaign || sending) return;
        set(null);
        if (!dirty && draft?.standing.kind === 'saved') versions.select(target);
    }, [dirty, target, sending, campaign, draft, versions]);

    return {
        waiting: target !== null || sending,
        /** Whether another version is on its way to the screen. */
        leaving: target !== null,
        dirty,
        discard: target !== null && campaign ? () => versions.select(target) : null,
        stay: () => set(null),
        open(id: number) {
            if (sending || target !== null || id === versions.opened.id) return;
            if (!dirty) return versions.select(id);
            set(id);
            if (!campaign) save?.();
        },
    };
}

export function useVersionWrite(logger: Logger) {
    const [busy, setBusy] = useState(false);
    const [failure, setFailure] = useState<string | null>(null);
    const request = useMemo(() => createLatestRequest(error => logger.error('Version write failed', error)), [logger]);
    useEffect(() => () => request.cancel(), [request]);
    return {
        busy, failure, clear: () => setFailure(null),
        run<T>(write: (signal: AbortSignal) => Promise<T>, result: (answer: T) => string | null) {
            if (busy) return;
            setBusy(true);
            setFailure(null);
            void request.run(write).then(outcome => settle(outcome, {
                done(answer) {
                    setBusy(false);
                    setFailure(result(answer));
                },
                failed() {
                    setBusy(false);
                    setFailure('editor.campaign.failed');
                },
            }));
        },
    };
}
