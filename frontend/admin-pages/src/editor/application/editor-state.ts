/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where the editor's screen stands: the draft is being read, it is on the screen, or it could not be read, with why.
 * The screen opens on neither a tree nor an empty one — the document carries no tree, so the editor reads the draft
 * through its own endpoint and says so while it waits.
 *
 * Once a draft is on the screen it holds five things and nothing else: the tree as the person has it, which part is
 * selected, which part's submenu the preview shows, the revision the next save must name, and where the saving
 * stands. Everything else is read from those —
 * which part the selection names, whether the screen is ahead of the saved draft, whether the saving has stopped —
 * so no second copy of a fact can disagree with the first.
 *
 * Where the saving stands is one of six things, and the three refusals of a save are three of them, because each asks
 * something different of the person: nothing at all once a save landed, mend the part when the engine would not read
 * the tree, and decide between their work and someone else's when the draft is no longer the one that was read. The
 * tree on the screen is never touched by any of them: what was typed stays typed.
 *
 * Changes to the tree are the model's (`tree-edits.ts`); nothing here edits a part.
 */
import { settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import type { Refusal } from '../domain/tree-changes.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import type { DraftLoading } from './ports.ts';

interface SaveStandings {
    /** Nothing has been saved or refused since the draft was read. */
    fresh: Record<never, never>;
    /** A save is on its way. */
    sending: Record<never, never>;
    /** The draft was saved; `at` is the moment it landed, in milliseconds since the epoch. */
    saved: { readonly at: number };
    /** The engine would not read the tree: the place of the fault. Saving goes on with the next change. */
    refusedTree: { readonly path: string };
    /** Someone else has saved the draft: nothing is saved any more until the menu is read again. */
    stale: Record<never, never>;
    /** The save failed as a request. Saving goes on with the next change. */
    failed: { readonly failure: RequestFailure };
}

export type SaveStandingKind = keyof SaveStandings;

export type SaveStanding<K extends SaveStandingKind = SaveStandingKind> =
    { [P in K]: { readonly kind: P } & SaveStandings[P] }[K];

/** The draft a person has on the screen. */
export interface DraftOnScreen {
    readonly tree: Tree;
    /** The identifier of the selected part; null when none is. */
    readonly selected: string | null;
    /** The identifier of the part whose submenu the preview is showing; null when it shows none. */
    readonly previewed: string | null;
    /** The revision the next save must name. */
    readonly revision: number;
    /** The tree's own counter as it stood when the server last accepted a save of it. */
    readonly saved: number;
    readonly standing: SaveStanding;
    /** Why the last change to the tree was refused by the kinds; null when the last one was not. */
    readonly refusal: Refusal | null;
}

interface EditorStates {
    loading: Record<never, never>;
    ready: { readonly draft: DraftOnScreen };
    failed: { readonly failure: RequestFailure };
}

export type EditorStatus = keyof EditorStates;

export type EditorState<S extends EditorStatus = EditorStatus> =
    { [P in S]: { readonly status: P } & EditorStates[P] }[S];

interface EditorEvents {
    /** The draft is being read, for the first time or again. */
    reading: Record<never, never>;
    read: { readonly tree: Tree; readonly revision: number };
    unread: { readonly failure: RequestFailure };
    selected: { readonly partId: string | null };
    /** The preview is showing the submenu of a part, or of none. */
    previewShows: { readonly partId: string | null };
    changed: { readonly tree: Tree };
    changeRefused: { readonly refusal: Refusal };
    refusalDismissed: Record<never, never>;
    saveStarted: Record<never, never>;
    /** A save the server accepted: the next revision, which change it carried, and when it landed. */
    saved: { readonly revision: number; readonly savedTree: number; readonly at: number };
    saveRefusedTree: { readonly path: string };
    saveStale: Record<never, never>;
    saveFailed: { readonly failure: RequestFailure };
}

export type EditorEventType = keyof EditorEvents;

export type EditorEvent<K extends EditorEventType = EditorEventType> =
    { [P in K]: { readonly type: P } & EditorEvents[P] }[K];

/** The draft on the screen changed by `change`; the screen as it is when no draft is on it. */
const inDraft = (state: EditorState, change: (draft: DraftOnScreen) => DraftOnScreen): EditorState =>
    (state.status === 'ready' ? { status: 'ready', draft: change(state.draft) } : state);

const handlers: { readonly [K in EditorEventType]: (state: EditorState, event: EditorEvent<K>) => EditorState } = {
    reading: () => ({ status: 'loading' }),
    read: (_state, event) => ({
        status: 'ready',
        draft: {
            tree: event.tree,
            selected: null,
            previewed: null,
            revision: event.revision,
            saved: event.tree.revision,
            standing: { kind: 'fresh' },
            refusal: null,
        },
    }),
    unread: (_state, event) => ({ status: 'failed', failure: event.failure }),
    selected: (state, event) => inDraft(state, (draft) => ({ ...draft, selected: event.partId, refusal: null })),
    previewShows: (state, event) => inDraft(state, (draft) => ({ ...draft, previewed: event.partId })),
    changed: (state, event) => inDraft(state, (draft) => ({ ...draft, tree: event.tree, refusal: null })),
    changeRefused: (state, event) => inDraft(state, (draft) => ({ ...draft, refusal: event.refusal })),
    refusalDismissed: (state) => inDraft(state, (draft) => ({ ...draft, refusal: null })),
    saveStarted: (state) => inDraft(state, (draft) => ({ ...draft, standing: { kind: 'sending' } })),
    saved: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        revision: event.revision,
        saved: event.savedTree,
        standing: { kind: 'saved', at: event.at },
    })),
    saveRefusedTree: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        standing: { kind: 'refusedTree', path: event.path },
    })),
    saveStale: (state) => inDraft(state, (draft) => ({ ...draft, standing: { kind: 'stale' } })),
    saveFailed: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        standing: { kind: 'failed', failure: event.failure },
    })),
};

export function reduceEditor<K extends EditorEventType>(state: EditorState, event: EditorEvent<K>): EditorState {
    return handlers[event.type](state, event);
}

/** The reducer the screen's hook holds: every event of the editor. */
export const editorReducer = (state: EditorState, event: EditorEvent): EditorState => reduceEditor(state, event);

/** The editor as it opens: reading the draft of the menu the page is open on. */
export const openEditor = (): EditorState => ({ status: 'loading' });

/** The draft on the screen; null while none is. */
export const draftOf = (state: EditorState): DraftOnScreen | null => (state.status === 'ready' ? state.draft : null);

/** Whether the draft saves itself no more: someone else has saved it. */
export const autosaveStopped = (draft: DraftOnScreen): boolean => draft.standing.kind === 'stale';

/** Whether the screen holds a change the saved draft does not. */
export const unsaved = (draft: DraftOnScreen): boolean => draft.tree.revision !== draft.saved;

/** The selected part, read from the tree; null when none is selected or the selected one has left the tree. */
export const selectedPart = (draft: DraftOnScreen): Part | null =>
    (draft.selected === null ? null : locate(draft.tree.parts, draft.selected)?.part ?? null);

/**
 * Reads the draft through the screen's one reading: a newer one replaces the one before it, whose answer is then
 * dropped, so a reading asked for twice can never put the older draft on the screen.
 */
export function readDraft(
    loading: DraftLoading,
    request: LatestRequest,
    dispatch: (event: EditorEvent) => void
): Promise<void> {
    dispatch({ type: 'reading' });

    return request.run((signal) => loading.read(signal)).then((outcome) => settle(outcome, {
        done: (draft) => dispatch({ type: 'read', tree: draft.tree, revision: draft.revision }),
        failed: (failure) => dispatch({ type: 'unread', failure }),
    }));
}
