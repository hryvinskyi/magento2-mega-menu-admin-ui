/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the editor's screen to its endpoints: it reads the version on the screen when the screen opens and whenever
 * another one is opened, reads it again when a person asks for it, puts every change through the kinds and hands it
 * to the saving of that version. Only a draft saves itself while the person types.
 *
 * Once a save has landed the server counts the changes of the version against what is live again, through one latest
 * request, so the count on the screen is always the server's and never one the screen worked out.
 *
 * Reading goes through one latest request, so a reading asked for twice can never put the older draft on the screen,
 * and leaving the page aborts whatever is in flight and stops the saving for good. An admin who may not change the
 * menu gets no saving at all and nothing to change it with: `edit` is nothing, `saveNow` is nothing, and a region
 * given nothing offers nothing. Why a request failed goes to the logger; the person reads the page's own words.
 *
 * `saveNow` is the same saving the screen does by itself, asked for at once instead of after its wait, which is how a
 * person makes the draft one the shop has without waiting; it is also how a save that failed is sent again.
 *
 * A change of the menu's Design or of its placement is put on the screen as it is and saved like a change of the
 * tree; neither passes the kinds, which know only parts.
 *
 * A tree the engine refuses is said by the place of its fault as the person knows it — the part by the name the tree
 * shows it under, with the names of what the menu links to that `linked` reads at the moment, and the field by its
 * label — never by the engine's path into the document.
 */
import { useEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { createLatestRequest, settle, type Logger } from '@hryvinskyi/admin-ui';
import type { FromThePreview, FromThePreviewType } from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import type { EditorFacts } from '../adapters/editor-document.ts';
import { createAutosave, type Clock, type Timers } from '../application/autosave.ts';
import {
    editorReducer,
    openEditor,
    readDraft,
    type EditorEvent,
    type EditorState,
    type EditorTab,
} from '../application/editor-state.ts';
import { versionSaving } from '../application/version-saving.ts';
import type { Campaigns, ChangeCounting, DraftLoading, DraftSaving } from '../application/ports.ts';
import { editDraft, type TreeEdit } from '../application/tree-edits.ts';
import { NOTHING_LINKED, type LinkedThings } from '../domain/linked-things.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import type { MenuVersion } from '../domain/menu-versions.ts';
import type { Placement } from '../domain/placement.ts';
import { refusedPlace } from './refused-place.ts';

const UNREADABLE = 'The menu could not be read.';
const UNSAVED = 'The menu could not be saved.';
const UNCOUNTED = 'The changes of the version could not be counted.';

/** What the screen reaches: its endpoints, and the time the saving waits by. */
export interface EditorPorts {
    readonly loading: DraftLoading;
    readonly saving: DraftSaving;
    readonly campaigns?: Campaigns | undefined;
    readonly counting: ChangeCounting;
    readonly timers: Timers;
    readonly clock: Clock;
}

/**
 * What each thing the preview says becomes on the draft: clicking a part chooses it, as clicking its row does. What the
 * render left out for its visit is no fact of the draft, so it changes nothing here and is the visit's to keep. That
 * the frame is ready, what it drew, a block asked for in it and a bar item picked under figures change nothing on the
 * draft either.
 */
const fromThePreview: {
    readonly [K in FromThePreviewType]: (saying: FromThePreview<K>) => EditorEvent | null;
} = {
    ready: () => null,
    partClicked: (saying) => ({ type: 'selected', partId: saying.partId }),
    submenuShown: (saying) => ({ type: 'previewShows', partId: saying.partId }),
    partsHidden: () => null,
    addBlockAsked: () => null,
    drawn: () => null,
    barItemPicked: () => null,
};

/** What a person can do on the screen. */
export interface EditorActions {
    /** Selects a part, or nothing. */
    select(partId: string | null): void;
    /** Opens a tab of the menu's column. */
    showTab(tab: EditorTab): void;
    /** Changes the menu's Design; null when the admin may not change the menu. */
    readonly setDesign: ((design: MenuDesign) => void) | null;
    /** Changes where the menu is placed; null when the admin may not change the menu. */
    readonly setPlacement: ((placement: Placement) => void) | null;
    /** What a person did in the preview of the draft, which the preview says. */
    heard(saying: FromThePreview): void;
    /** Changes the menu; null when the admin may not change it. */
    readonly edit: ((edit: TreeEdit) => void) | null;
    /** Saves what is on the screen now, without waiting; null when the admin may not change the menu. */
    readonly saveNow: (() => void) | null;
    /** Reads the version again, losing what is on the screen. */
    reload(): void;
    /** A version write outside the draft save found a conflicting edit. */
    stale(): void;
    /** Says no more about the saving. */
    dismissSave(): void;
    /** The draft was sent to be published at this revision. */
    publishing(revision: number): void;
    /** The draft that was sent is live: its changes are counted against it. */
    wentLive(): void;
    retryComparison(): void;
    /** Says no more about the change the kinds refused. */
    dismissRefusal(): void;
    /** Says no more about what the last change took apart, which then stays as it is. */
    dismissConversion(): void;
}

/** Both creating dates and changing a dated tree affect visitors. */
export const changesVersion = (facts: Pick<EditorFacts, 'mayChange' | 'mayPublish'>, opened: MenuVersion): boolean =>
    facts.mayChange && (opened.kind === 'draft' ||
        (opened.kind === 'campaign' && (opened.startsAt === null || facts.mayPublish)));

export interface EditorControls {
    readonly state: EditorState;
    readonly actions: EditorActions;
}

export function useEditor(
    facts: EditorFacts,
    ports: EditorPorts,
    logger: Logger,
    linked: () => LinkedThings = (): LinkedThings => NOTHING_LINKED,
    opened: MenuVersion = facts.version
): EditorControls {
    const { loading, saving, counting, timers, clock } = ports;
    const { descriptions } = facts;
    const mayChange = changesVersion(facts, opened);
    const version = opened.id;
    const [state, dispatch] = useReducer(editorReducer, null, openEditor);
    const latest = useRef(state);
    latest.current = state;
    const gateway = useMemo(() => versionSaving(opened.kind, {
        draft: saving, campaigns: ports.campaigns,
        current: () => {
            if (latest.current.status !== 'ready') throw new Error('No campaign is loaded.');
            const { version, campaignSource } = latest.current.draft;
            return { version: version ?? opened, baseKey: campaignSource.baseKey };
        },
    }), [saving, ports.campaigns, opened]);
    const latestLinked = useRef(linked);
    latestLinked.current = linked;
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNREADABLE, error)),
        [logger]
    );
    const recount = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNCOUNTED, error)),
        [logger]
    );
    const countAgain = useMemo(
        () => (): void => {
            const comparison = counting.comparison;
            if (comparison) dispatch({ type: 'comparing' });
            void recount.run(async signal => {
                if (!comparison) return { changed: await counting.count(version, signal) };
                const loaded = await comparison(version, signal);
                if (loaded.version && (loaded.version.id !== version || loaded.version.kind !== opened.kind)) {
                    throw new Error('The comparison does not match the selected menu version.');
                }
                return loaded;
            }).then(outcome => settle(outcome, {
                done: result => dispatch({ type: 'counted', result }),
                failed: () => dispatch({ type: 'comparisonFailed' }),
            }));
        },
        [recount, counting, version, opened.kind]
    );
    const autosave = useMemo(
        () => (mayChange && gateway
            ? createAutosave({
                saving: gateway,
                explicitOnly: opened.kind === 'campaign',
                timers,
                clock,
                dispatch: (event: EditorEvent): void => {
                    dispatch(event);
                    if (event.type === 'saveStarted') recount.cancel();
                    if (event.type === 'saved') countAgain();
                },
                state: (): EditorState => latest.current,
                report: (error: unknown): void => logger.error(UNSAVED, error),
                whereIs: refusedPlace(descriptions, () => latestLinked.current()),
            })
            : null),
        [mayChange, gateway, opened.kind, timers, clock, logger, descriptions, countAgain, recount]
    );
    useEffect(() => {
        void readDraft(loading, request, dispatch, version, opened.kind);

        return (): void => {
            request.cancel();
            recount.cancel();
            autosave?.cancel();
        };
    }, [loading, request, recount, autosave, version, opened.kind]);

    const actions = useMemo((): EditorActions => ({
        select: (partId: string | null): void => dispatch({ type: 'selected', partId }),
        showTab: (tab: EditorTab): void => dispatch({ type: 'tabShown', tab }),
        setDesign: autosave === null || opened.kind !== 'draft'
            ? null
            : (design: MenuDesign): void => {
                dispatch({ type: 'designChanged', design });
                autosave.changed();
            },
        setPlacement: autosave === null || opened.kind !== 'draft'
            ? null
            : (placement: Placement): void => {
                dispatch({ type: 'placementChanged', placement });
                autosave.changed();
            },
        heard: <K extends FromThePreviewType>(saying: FromThePreview<K>): void => {
            const event = fromThePreview[saying.type](saying);
            if (event !== null) {
                dispatch(event);
            }
        },
        edit: autosave === null
            ? null
            : (edit: TreeEdit): void => editDraft(
                { descriptions, dispatch, state: (): EditorState => latest.current, autosave },
                edit
            ),
        saveNow: autosave === null ? null : (): void => autosave.saveNow(),
        reload(): void {
            recount.cancel();
            void readDraft(loading, request, dispatch, version, opened.kind);
        },
        dismissSave: (): void => dispatch({ type: 'saveNoticeDismissed' }),
        stale: () => dispatch({ type: 'saveStale' }),
        publishing: (revision) => dispatch({ type: 'publishing', revision }),
        wentLive() {
            dispatch({ type: 'wentLive' });
            countAgain();
        },
        retryComparison() {
            if (latest.current.status !== 'ready') return;
            const { comparison, standing } = latest.current.draft;
            if (comparison?.status === 'failed' && standing.kind !== 'stale' && standing.kind !== 'sending') {
                countAgain();
            }
        },
        dismissRefusal: (): void => dispatch({ type: 'refusalDismissed' }),
        dismissConversion: (): void => dispatch({ type: 'conversionDismissed' }),
    }), [descriptions, autosave, opened.kind, loading, request, version, recount, countAgain]);

    return { state, actions };
}
