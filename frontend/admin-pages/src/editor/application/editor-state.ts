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
 * Once a draft is on the screen it holds what the person edits — the tree, the menu's Design and where the menu is
 * placed — beside what the server last accepted of each, which part is selected, which part's submenu the preview
 * shows, which tab of the menu's column is open, the revision the next save must name, the headers the last
 * accepted save said a publish would take, and where the saving stands. Everything else is read from those —
 * which part the selection names, whether the screen is ahead of the saved draft, whether the saving has stopped —
 * so no second copy of a fact can disagree with the first.
 *
 * The screen is ahead of the saved draft when any of the three differs from what the server last accepted of it: the
 * tree by its own counter, the Design and the placement by value, so a choice changed and changed back asks for no
 * save.
 *
 * Picking a part keeps the Design tab, where the part's own design shows, and leaves Placement, which has nothing of a
 * part's, for Items, where the part's settings open. Leaving a tab keeps the part picked.
 *
 * Where the saving stands is one of eight things, and the five refusals of a save are five of them, because each asks
 * something different of the person: nothing at all once a save landed, mend what the engine would not read — the
 * tree, the Design or the placement — and decide between their work and someone else's when the draft is no longer
 * the one that was read. Nothing on the screen is touched by any of them: what was typed stays typed.
 *
 * Changes to the tree are the model's (`tree-edits.ts`); nothing here edits a part.
 */
import { settle, type LatestRequest, type RequestFailure } from '@hryvinskyi/admin-ui';
import type { Conversion, Converted } from '../domain/conversion.ts';
import type { Refusal } from '../domain/tree-changes.ts';
import { sameDesign, type MenuDesign } from '../domain/menu-design.ts';
import { samePlacement, type Placement } from '../domain/placement.ts';
import { locate, type Part, type Tree } from '../domain/tree.ts';
import type { HeaderTakeover } from '../../shared/domain/publication.ts';
import type { Comparison, DraftLoading, LoadedDraft } from './ports.ts';
import type { MenuVersion } from '../domain/menu-versions.ts';

/** The tabs of the menu's column: its parts, its Design, and where it is placed. */
export const EDITOR_TABS = ['items', 'design', 'place'] as const;

export type EditorTab = (typeof EDITOR_TABS)[number];

interface SaveStandings {
    /** Nothing has been saved or refused since the draft was read. */
    fresh: Record<never, never>;
    /** A save is on its way. */
    sending: Record<never, never>;
    /**
     * The draft was saved; `at` is the moment it landed, in milliseconds since the epoch, and `asked` whether the
     * screen still answers a save the person asked for, which it does until they change the menu or dismiss it.
     */
    saved: { readonly at: number; readonly asked: boolean };
    /**
     * The engine would not read the tree: the place of the fault, named as the person knows it — the part and its
     * field. Saving goes on with the next change.
     */
    refusedTree: { readonly path: string };
    /** The engine would not read the Design: the place of the fault. Saving goes on with the next change. */
    refusedDesign: { readonly path: string };
    /** The engine would not read the placement: the place of the fault. Saving goes on with the next change. */
    refusedPlacement: { readonly path: string };
    /** Someone else has saved the draft: nothing is saved any more until the menu is read again. */
    stale: Record<never, never>;
    /** The save failed as a request. Saving goes on with the next change. */
    failed: { readonly failure: RequestFailure };
}

export type SaveStandingKind = keyof SaveStandings;

export type SaveStanding<K extends SaveStandingKind = SaveStandingKind> =
    { [P in K]: { readonly kind: P } & SaveStandings[P] }[K];

/** The draft a person has on the screen. */
export interface DraftOnScreen extends Comparison {
    /** A comparison with what is live that is on its way or failed; none once one was answered. */
    readonly comparison?: { readonly status: 'reading' | 'failed' } | undefined;
    /**
     * The revision this screen asked to have published, until a comparison with another menu live than before is
     * accepted: the menu that is live changed because of this screen, and not because of somebody else. It is known from
     * the asking on, since an answer may come late or never while the draft goes live and is changed and saved again.
     */
    readonly published?: number | undefined;
    /** A campaign starts from one load. Its edits keep the original regular menu's key. */
    readonly campaignSource: Pick<LoadedDraft, 'tree' | 'baseKey' | 'revision' | 'previewToken'>;
    readonly version?: MenuVersion | undefined;
    /** The last change of the tree, when it took something apart; gone with the next one. */
    readonly converted?: Converted | undefined;
    readonly tree: Tree;
    readonly design: MenuDesign;
    readonly placement: Placement;
    /** The Design as the server last accepted it. */
    readonly savedDesign: MenuDesign;
    /** The placement as the server last accepted it. */
    readonly savedPlacement: Placement;
    /** The tab of the menu's column that is open. */
    readonly tab: EditorTab;
    /** The headers the last accepted save said a publish would take; null until a save is accepted. */
    readonly headers: readonly HeaderTakeover[] | null;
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
    read: LoadedDraft;
    unread: { readonly failure: RequestFailure };
    selected: { readonly partId: string | null };
    /** The preview is showing the submenu of a part, or of none. */
    previewShows: { readonly partId: string | null };
    changed: { readonly tree: Tree; readonly conversion?: Conversion };
    /** The person wants to hear no more of what the last change took apart. */
    conversionDismissed: Record<never, never>;
    designChanged: { readonly design: MenuDesign };
    placementChanged: { readonly placement: Placement };
    /** The person opened a tab of the menu's column. */
    tabShown: { readonly tab: EditorTab };
    changeRefused: { readonly refusal: Refusal };
    refusalDismissed: Record<never, never>;
    saveStarted: Record<never, never>;
    /**
     * A save the server accepted: the next revision, what it carried — the tree's counter, the Design and the
     * placement — the headers a publish would now take, when it landed and whether the person asked for it.
     */
    saved: {
        readonly revision: number;
        readonly savedTree: number;
        readonly savedDesign: MenuDesign;
        readonly savedPlacement: Placement;
        readonly headers: readonly HeaderTakeover[];
        readonly at: number;
        readonly asked: boolean;
    };
    /** The draft was sent to be published at this revision, so it may be live from here on. */
    publishing: { readonly revision: number };
    /** The draft this screen published is live. */
    wentLive: Record<never, never>;
    comparing: Record<never, never>;
    comparisonFailed: Record<never, never>;
    /** The server counted the changes of the version again. */
    counted: { readonly result: LoadedDraft | Pick<Comparison, 'changed'> };
    /** The person dismissed what the screen said of the saving. */
    saveNoticeDismissed: Record<never, never>;
    saveRefusedTree: { readonly path: string };
    saveRefusedDesign: { readonly path: string };
    saveRefusedPlacement: { readonly path: string };
    saveStale: Record<never, never>;
    saveFailed: { readonly failure: RequestFailure };
}

export type EditorEventType = keyof EditorEvents;

export type EditorEvent<K extends EditorEventType = EditorEventType> =
    { [P in K]: { readonly type: P } & EditorEvents[P] }[K];

/** The draft on the screen changed by `change`; the screen as it is when no draft is on it. */
const inDraft = (state: EditorState, change: (draft: DraftOnScreen) => DraftOnScreen): EditorState =>
    (state.status === 'ready' ? { status: 'ready', draft: change(state.draft) } : state);

/** Where the saving stands once the person changes the menu again: a save they asked for is answered no more. */
const quieted = (standing: SaveStanding): SaveStanding =>
    (standing.kind === 'saved' ? { ...standing, asked: false } : standing);

/** Where the saving stands once the person dismisses what the screen says of it. */
const dismissed: { readonly [K in SaveStandingKind]: (standing: SaveStanding<K>) => SaveStanding } = {
    fresh: (standing) => standing,
    sending: (standing) => standing,
    saved: (standing) => ({ ...standing, asked: false }),
    refusedTree: (standing) => standing,
    refusedDesign: (standing) => standing,
    refusedPlacement: (standing) => standing,
    stale: (standing) => standing,
    failed: () => ({ kind: 'fresh' }),
};

const dismiss = <K extends SaveStandingKind>(standing: SaveStanding<K>): SaveStanding => dismissed[standing.kind](standing);

const handlers: { readonly [K in EditorEventType]: (state: EditorState, event: EditorEvent<K>) => EditorState } = {
    reading: () => ({ status: 'loading' }),
    read: (_state, event) => ({
        status: 'ready',
        draft: {
            campaignSource: {
                tree: event.tree, baseKey: event.baseKey, revision: event.revision, previewToken: event.previewToken ?? null,
            },
            tree: event.tree,
            linked: event.linked,
            comparisonBase: event.comparisonBase,
            version: event.version,
            changes: event.changes,
            design: event.design,
            placement: event.placement,
            savedDesign: event.design,
            savedPlacement: event.placement,
            tab: 'items',
            headers: null,
            selected: null,
            previewed: null,
            revision: event.revision,
            saved: event.tree.revision,
            changed: event.changed,
            standing: { kind: 'fresh' },
            refusal: null,
        },
    }),
    unread: (_state, event) => ({ status: 'failed', failure: event.failure }),
    selected: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        selected: event.partId,
        tab: event.partId !== null && draft.tab === 'place' ? 'items' : draft.tab,
        refusal: null,
    })),
    previewShows: (state, event) => inDraft(state, (draft) => ({ ...draft, previewed: event.partId })),
    changed: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        tree: event.tree,
        converted: event.conversion && { previous: draft.tree, made: event.conversion },
        refusal: null,
        standing: quieted(draft.standing),
    })),
    conversionDismissed: (state) => inDraft(state, (draft) => ({ ...draft, converted: undefined })),
    designChanged: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        design: event.design,
        standing: quieted(draft.standing),
    })),
    placementChanged: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        placement: event.placement,
        standing: quieted(draft.standing),
    })),
    tabShown: (state, event) => inDraft(state, (draft) => ({ ...draft, tab: event.tab })),
    changeRefused: (state, event) => inDraft(state, (draft) => ({ ...draft, refusal: event.refusal })),
    refusalDismissed: (state) => inDraft(state, (draft) => ({ ...draft, refusal: null })),
    saveStarted: (state) => inDraft(state, draft => ({
        ...draft, standing: { kind: 'sending' },
        comparison: draft.comparison && { status: 'failed' },
    })),
    saved: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        revision: event.revision,
        saved: event.savedTree,
        savedDesign: event.savedDesign,
        savedPlacement: event.savedPlacement,
        headers: event.headers,
        standing: { kind: 'saved', at: event.at, asked: event.asked },
    })),
    publishing: (state, event) => inDraft(state, draft => ({ ...draft, published: event.revision })),
    // The headers a publish named are the menu's own once it went live.
    wentLive: (state) => inDraft(state, draft => ({ ...draft, headers: [] })),
    comparing: (state) => inDraft(state, draft => ({ ...draft, comparison: { status: 'reading' } })),
    comparisonFailed: (state) => inDraft(state, draft => ({ ...draft, comparison: { status: 'failed' } })),
    counted: (state, event) => inDraft(state, draft => {
        const result = event.result;
        if (!('revision' in result)) return { ...draft, comparison: undefined, changed: result.changed };
        const { revision, tree, baseKey, comparisonBase, changed, changes, linked } = result;
        const campaign = result.version?.kind === 'campaign';
        const differentBase = baseKey !== draft.campaignSource.baseKey;
        if (revision < draft.revision || (campaign && differentBase)) {
            return { ...draft, comparison: { status: 'failed' } };
        }
        // Before first publication each accepted draft revision becomes its own campaign base.
        const unpublished = !draft.comparisonBase && !comparisonBase;
        // What this screen published differs from its draft only by what was saved after the publish.
        const publishedHere = draft.published !== undefined
            && (revision !== draft.published || !changes?.tree.length);
        if (revision !== draft.revision || (differentBase && !unpublished && !publishedHere)) {
            return { ...draft, comparison: undefined, standing: { kind: 'stale' } };
        }
        return {
            ...draft, comparison: undefined, changed, changes, linked, comparisonBase,
            published: differentBase && !unpublished ? undefined : draft.published,
            campaignSource: campaign ? draft.campaignSource : { tree, baseKey, revision },
        };
    }),
    saveNoticeDismissed: (state) => inDraft(state, (draft) => ({ ...draft, standing: dismiss(draft.standing) })),
    saveRefusedTree: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        standing: { kind: 'refusedTree', path: event.path },
    })),
    saveRefusedDesign: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        standing: { kind: 'refusedDesign', path: event.path },
    })),
    saveRefusedPlacement: (state, event) => inDraft(state, (draft) => ({
        ...draft,
        standing: { kind: 'refusedPlacement', path: event.path },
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

/** Whether the screen holds a change the saved draft does not: of the tree, the Design or the placement. */
export const unsaved = (draft: DraftOnScreen): boolean => draft.tree.revision !== draft.saved
    || !sameDesign(draft.design, draft.savedDesign)
    || !samePlacement(draft.placement, draft.savedPlacement);

/**
 * Saved settings that differ from live and have no individual field rows. A menu whose header another menu holds is
 * placed anew by a publish, even where it was: `opened` are the headers a publish would take, as the page opened.
 */
export function changedSettings(
    draft: DraftOnScreen | null, live: { design: MenuDesign; placement: Placement } | null, opened: readonly HeaderTakeover[]
) {
    return {
        design: !!draft && !!live && !draft.changes?.design.length && !sameDesign(draft.savedDesign, live.design),
        placement: !!draft && !!live
            && (!samePlacement(draft.savedPlacement, live.placement) || (draft.headers ?? opened).length > 0),
    };
}

/** The selected part, read from the tree; null when none is selected or the selected one has left the tree. */
export const selectedPart = (draft: DraftOnScreen): Part | null =>
    (draft.selected === null ? null : locate(draft.tree.parts, draft.selected)?.part ?? null);

/**
 * Reads the version through the screen's one reading: a newer one replaces the one before it, whose answer is then
 * dropped, so a reading asked for twice can never put the older draft on the screen.
 */
export function readDraft(
    loading: DraftLoading,
    request: LatestRequest,
    dispatch: (event: EditorEvent) => void,
    version: number,
    kind: MenuVersion['kind'] = 'draft'
): Promise<void> {
    dispatch({ type: 'reading' });

    return request.run(async signal => {
        const draft = await loading.read(signal, version);
        if (draft.version && (draft.version.id !== version || draft.version.kind !== kind)) {
            throw new Error('The loaded version does not match the selected menu version.');
        }
        return draft;
    }).then((outcome) => settle(outcome, {
        done: draft => dispatch({ type: 'read', ...draft }),
        failed: (failure) => dispatch({ type: 'unread', failure }),
    }));
}
