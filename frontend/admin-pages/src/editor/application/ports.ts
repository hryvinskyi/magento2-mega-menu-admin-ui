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
 *
 * Publishing is a port of its own, held only by an admin whose role may publish, and it carries nothing: what goes
 * live is the draft the shop has stored. It answers the same way a save does — the version that went live, or the
 * engine's reason for publishing nothing.
 */
import type { NewPart } from '../domain/category-group.ts';
import type { StoredObject } from '../domain/stored-values.ts';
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

interface PublishAnswers {
    /** The draft is live; the number is the one the new version got. */
    published: { readonly version: number };
    /** The draft does not differ from what is live, so nothing was published. */
    nothingToPublish: Record<never, never>;
}

export type PublishAnswerKind = keyof PublishAnswers;

export type PublishAnswer<K extends PublishAnswerKind = PublishAnswerKind> =
    { [P in K]: { readonly kind: P } & PublishAnswers[P] }[K];

export interface MenuPublishing {
    /** Makes the stored draft of the menu the page is open on live. */
    publish(signal: AbortSignal): Promise<PublishAnswer>;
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

/**
 * One thing of the shop a menu could link to, as the server found it. The reference is the whole of what goes into
 * the tree, so a screen adds it without knowing what a reference of that kind holds.
 */
export interface FoundThing {
    /** The code of the kind of reference that found it. */
    readonly kind: string;
    /** What that kind reads under. */
    readonly label: string;
    readonly reference: StoredObject;
    /** Its own name in the store view that was searched. */
    readonly name: string;
    /** What tells it from another thing of the same name; empty when nothing does. */
    readonly path: string;
}

/** One page of what a search found, and whether another page follows it. */
export interface FoundPage {
    readonly things: readonly FoundThing[];
    readonly more: boolean;
}

export interface ThingSearching {
    /**
     * What the shop has whose name holds the words, in one store view, one page at a time; rejects when the answer
     * is no page of things. How many a page holds is the server's.
     */
    find(words: string, storeId: number, page: number, signal: AbortSignal): Promise<FoundPage>;
}

/**
 * One subcategory a category group considers, as the server answers it for one store view. Which rule leaves a
 * subcategory out is the server's: it travels as the rule's own name, which the screen words, so a rule a later
 * version of the engine adds is still shown rather than swallowed.
 */
export interface GroupEntry {
    readonly categoryId: number;
    /** The title the menu will print for it. */
    readonly title: string;
    /** The title typed for it in this group, in the store view asked about; empty when it has none. */
    readonly ownTitle: string;
    readonly badge: string;
    /** The rule that leaves it out of the menu; empty for a subcategory the menu prints. */
    readonly leftOut: string;
}

export interface GroupViewing {
    /**
     * The subcategories of one category group of this menu, in the catalogue's order, as one store view shows them;
     * rejects when the answer is no list of subcategories.
     */
    read(partId: string, storeId: number, signal: AbortSignal): Promise<readonly GroupEntry[]>;
}

export interface GroupConverting {
    /**
     * The links a category group of this menu becomes, worked out for one store view; rejects when the answer is no
     * part, and when the engine refuses the group the conversion.
     */
    linksOf(partId: string, storeId: number, signal: AbortSignal): Promise<NewPart>;
}

/** A message another document posted to this page, as the editor is handed one. */
export interface PostedMessage {
    /** The origin of the document that posted it. */
    readonly origin: string;
    /** The window it was posted from, which is how one frame of this page is told from another. */
    readonly source: unknown;
    /** What was posted, unread. */
    readonly data: unknown;
}

export interface PreviewMessages {
    /** Hears every message posted to this page until the function it answers with is called. */
    listen(heard: (posted: PostedMessage) => void): () => void;
}
