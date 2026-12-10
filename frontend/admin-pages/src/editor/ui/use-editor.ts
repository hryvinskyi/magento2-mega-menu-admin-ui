/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Binds the editor's screen to its endpoints: it reads the draft when the screen opens, reads it again when a person
 * asks for it, puts every change through the kinds and hands it to the saving, which saves it by itself.
 *
 * Reading goes through one latest request, so a reading asked for twice can never put the older draft on the screen,
 * and leaving the page aborts whatever is in flight and stops the saving for good. An admin who may not change the
 * menu gets no saving at all and nothing to change it with: `edit` is nothing, `saveNow` is nothing, and a region
 * given nothing offers nothing. Why a request failed goes to the logger; the person reads the page's own words.
 *
 * `saveNow` is the same saving the screen does by itself, asked for at once instead of after its wait, which is how a
 * person makes the draft one the shop has without waiting.
 */
import { useEffect, useMemo, useReducer, useRef } from 'preact/hooks';
import { createLatestRequest, type Logger } from '@hryvinskyi/admin-ui';
import type { EditorFacts } from '../adapters/editor-document.ts';
import { createAutosave, type Clock, type Timers } from '../application/autosave.ts';
import { editorReducer, openEditor, readDraft, type EditorEvent, type EditorState } from '../application/editor-state.ts';
import type { DraftLoading, DraftSaving } from '../application/ports.ts';
import type { PreviewSaying, PreviewSayingKind } from '../application/preview-messages.ts';
import { editDraft, type TreeEdit } from '../application/tree-edits.ts';

const UNREADABLE = 'The menu could not be read.';
const UNSAVED = 'The menu could not be saved.';

/** What the screen reaches: its two endpoints, and the time the saving waits by. */
export interface EditorPorts {
    readonly loading: DraftLoading;
    readonly saving: DraftSaving;
    readonly timers: Timers;
    readonly clock: Clock;
}

/** What each thing the preview says becomes on the screen: clicking a part chooses it, as clicking its row does. */
const fromThePreview: {
    readonly [K in PreviewSayingKind]: (saying: PreviewSaying<K>) => EditorEvent;
} = {
    partClicked: (saying) => ({ type: 'selected', partId: saying.partId }),
    submenuShown: (saying) => ({ type: 'previewShows', partId: saying.partId }),
};

/** What a person can do on the screen. */
export interface EditorActions {
    /** Selects a part, or nothing. */
    select(partId: string | null): void;
    /** What a person did in the preview of the draft, which the preview says. */
    heard(saying: PreviewSaying): void;
    /** Changes the menu; null when the admin may not change it. */
    readonly edit: ((edit: TreeEdit) => void) | null;
    /** Saves what is on the screen now, without waiting; null when the admin may not change the menu. */
    readonly saveNow: (() => void) | null;
    /** Reads the draft again, losing what is on the screen. */
    reload(): void;
    /** Says no more about the change the kinds refused. */
    dismissRefusal(): void;
}

export interface EditorControls {
    readonly state: EditorState;
    readonly actions: EditorActions;
}

export function useEditor(facts: EditorFacts, ports: EditorPorts, logger: Logger): EditorControls {
    const { loading, saving, timers, clock } = ports;
    const { descriptions, mayChange } = facts;
    const [state, dispatch] = useReducer(editorReducer, null, openEditor);
    const latest = useRef(state);
    latest.current = state;
    const request = useMemo(
        () => createLatestRequest((error: unknown): void => logger.error(UNREADABLE, error)),
        [logger]
    );
    const autosave = useMemo(
        () => (mayChange
            ? createAutosave({
                saving,
                timers,
                clock,
                dispatch,
                state: (): EditorState => latest.current,
                report: (error: unknown): void => logger.error(UNSAVED, error),
            })
            : null),
        [mayChange, saving, timers, clock, logger]
    );
    useEffect(() => {
        void readDraft(loading, request, dispatch);

        return (): void => {
            request.cancel();
            autosave?.cancel();
        };
    }, [loading, request, autosave]);

    const actions = useMemo((): EditorActions => ({
        select: (partId: string | null): void => dispatch({ type: 'selected', partId }),
        heard: <K extends PreviewSayingKind>(saying: PreviewSaying<K>): void =>
            dispatch(fromThePreview[saying.kind](saying)),
        edit: autosave === null
            ? null
            : (edit: TreeEdit): void => editDraft(
                { descriptions, dispatch, state: (): EditorState => latest.current, autosave },
                edit
            ),
        saveNow: autosave === null ? null : (): void => autosave.saveNow(),
        reload: (): void => void readDraft(loading, request, dispatch),
        dismissRefusal: (): void => dispatch({ type: 'refusalDismissed' }),
    }), [descriptions, autosave, loading, request]);

    return { state, actions };
}
