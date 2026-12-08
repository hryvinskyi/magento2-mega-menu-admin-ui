/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the editor asks of the server, as the screen needs it. An adapter answers over the addresses of the page's
 * document and reads every answer before handing it on.
 *
 * Reading and saving are two ports, not one: the screen reads the draft when it opens and whenever a person asks for
 * it again, which an admin who may only look is allowed to do, while the saving exists only for an admin who may
 * change the menu. A screen that offers no change never holds the saving at all.
 *
 * A save answers one of three things — it was accepted, the engine will not read the tree, or the draft is no longer
 * the one that was read — and the three are an answer each, never an error: the screen says something different for
 * each, and a save that fails as a request (nothing came back, the deadline passed) is the fourth thing and rejects.
 * A save is sent once; it is never repeated on its own.
 */
import type { Tree } from '../domain/tree.ts';

/** A draft as it was read: its tree, and the revision a save of it must name. */
export interface LoadedDraft {
    readonly tree: Tree;
    readonly revision: number;
}

export interface DraftLoading {
    /** The draft of the menu the page is open on; rejects when the answer is not a draft. */
    read(signal: AbortSignal): Promise<LoadedDraft>;
}

interface SaveAnswers {
    /** It was saved; the revision is the one the next save must name. */
    saved: { readonly revision: number };
    /** The engine will not read the tree: the place of the fault in it. */
    refusedTree: { readonly path: string };
    /** Someone else has saved the draft since it was read; nothing was stored. */
    stale: Record<never, never>;
}

export type SaveAnswerKind = keyof SaveAnswers;

export type SaveAnswer<K extends SaveAnswerKind = SaveAnswerKind> =
    { [P in K]: { readonly kind: P } & SaveAnswers[P] }[K];

export interface DraftSaving {
    /** Saves the tree against the revision the draft was read at. */
    save(tree: Tree, revision: number, signal: AbortSignal): Promise<SaveAnswer>;
}

/** What a preview frame that has finished loading shows, as far as the editor is allowed to read it. */
export type FrameFinding =
    /** A page the storefront drew. */
    | 'drawn'
    /** The storefront's own sentence that the mega menu is switched off in this store view. */
    | 'switchedOff'
    /** The browser gives this page no document of the frame: the storefront refused to be framed, or it is another origin. */
    | 'unreadable';

/** The part of a frame the editor reads: the document it shows, which is nothing when the browser keeps it back. */
export interface FramedPage {
    readonly contentDocument: { querySelector(selector: string): unknown } | null;
}

export interface PreviewFrames {
    /** What a loaded frame shows. */
    read(frame: FramedPage): FrameFinding;
}
