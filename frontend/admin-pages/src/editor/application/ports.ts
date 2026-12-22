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
 * A save carries the whole of what a person edits — the tree, the Design and the placement — and answers one of five
 * things: it was accepted, the engine will not read the tree, the Design or the placement, or the draft is no longer
 * the one that was read. Each is an answer, never an error: the screen says something different for each, and a
 * save that fails as a request (nothing came back, the deadline passed) is the sixth thing and rejects. A save is
 * sent once; it is never repeated on its own.
 *
 * Publishing is a port of its own, held only by an admin whose role may publish, and may carry a time: what goes
 * live is the draft the shop has stored. It answers the same way a save does — the version that went live, or the
 * engine's reason for publishing nothing. An admin who may change the menu and not publish it holds the asking
 * instead: a request left on the stored draft for those who may.
 */
import type { Changes } from '../../shared/adapters/changes.ts';
import type { AskedPublish, HeaderTakeover } from '../../shared/domain/publication.ts';
import type { Dates } from '../../shared/scheduling.ts';
import type { MenuVersion, WordedMoment } from '../domain/menu-versions.ts';
import type { Catalogue } from '../domain/catalogue-rows.ts';
import type { DrawnIcon, IconLook } from '../domain/icons.ts';
import type { NewPart } from '../domain/part-shape.ts';
import type { KnownThing } from '../domain/linked-things.ts';
import type { MenuDesign } from '../domain/menu-design.ts';
import type { Placement } from '../domain/placement.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import type { Tree } from '../domain/tree.ts';

/** What a save of the draft carries: everything a person edits on the screen. */
export interface DraftContent {
    readonly tree: Tree;
    readonly design: MenuDesign;
    readonly placement: Placement;
}

export interface ComparisonSide {
    readonly tree: Tree;
    readonly linked?: readonly KnownThing[] | undefined;
}

/** Each list of changes travels with the names on either side of that comparison. */
export interface Comparison {
    readonly changed: number;
    readonly changes?: Changes | undefined;
    readonly linked?: readonly KnownThing[] | undefined;
    readonly comparisonBase?: ComparisonSide | null | undefined;
}

export interface LoadedDraft extends DraftContent, Comparison {
    readonly baseKey: string;
    readonly previewToken?: string | null;
    readonly revision: number;
    readonly version?: MenuVersion;
}

export interface DraftLoading {
    /**
     * A version of the menu the page is open on — the one named, else its draft; rejects when the answer is not a
     * version.
     */
    read(signal: AbortSignal, version?: number): Promise<LoadedDraft>;
}

export interface ChangeCounting {
    comparison?(version: number, signal: AbortSignal): Promise<LoadedDraft>;
    /**
     * How many changes a version of the menu the page is open on holds against what is live, as the server counts
     * them now; rejects when the answer is no list of changes.
     */
    count(version: number, signal: AbortSignal): Promise<number>;
}

interface SaveAnswers {
    /**
     * It was saved; the revision is the one the next save must name, and the headers are those a publish of the
     * draft would now take.
     */
    saved: { readonly revision: number; readonly headers: readonly HeaderTakeover[] };
    /** The engine will not read the tree: the place of the fault in it. */
    refusedTree: { readonly path: string };
    /** The engine will not read the Design: the place of the fault in it. */
    refusedDesign: { readonly path: string };
    /** The engine will not read the placement: the place of the fault in it. */
    refusedPlacement: { readonly path: string };
    /** Someone else has saved the draft since it was read; nothing was stored. */
    stale: Record<never, never>;
}

export type SaveAnswerKind = keyof SaveAnswers;

export type SaveAnswer<K extends SaveAnswerKind = SaveAnswerKind> =
    { [P in K]: { readonly kind: P } & SaveAnswers[P] }[K];

export interface DraftSaving {
    /** Saves what the draft holds against the revision it was read at. */
    save(content: DraftContent, revision: number, signal: AbortSignal): Promise<SaveAnswer>;
}

export type CampaignInput = { readonly tree: Tree; readonly name: string; readonly baseKey: string } & (
    | { readonly version?: never; readonly preserveSchedule?: never }
    | { readonly version: number; readonly revision: number; readonly preserveSchedule: true }
);
export interface Campaigns {
    saveCampaign(input: CampaignInput, signal: AbortSignal): Promise<
        | { kind: 'saved'; version: MenuVersion }
        | SaveAnswer<'stale' | 'refusedTree'>
        | { kind: 'tooLong' }
    >;
    /** A note left out keeps the one the campaign has. */
    scheduleCampaign(input: Dates & { version: number; revision: number; note?: string }, signal: AbortSignal): Promise<
        | { kind: 'scheduled'; version: MenuVersion }
        | { kind: 'stale' | 'invalidTime' }
    >;
}
export type CancelPublish = (signal: AbortSignal) => Promise<void>;

interface PublishAnswers {
    stale: Record<never, never>;
    scheduled: { readonly liveFrom: WordedMoment };
    timeNotAhead: Record<never, never>;
    /** The draft is live from the moment the shop says; the number is the one the new version got. */
    published: { readonly version: number; readonly liveFrom: WordedMoment };
    /** The draft does not differ from what is live, so nothing was published. */
    nothingToPublish: Record<never, never>;
}

export type PublishAnswerKind = keyof PublishAnswers;

export type PublishAnswer<K extends PublishAnswerKind = PublishAnswerKind> =
    { [P in K]: { readonly kind: P } & PublishAnswers[P] }[K];

export interface PublishInput {
    /** The draft as the person reviewed it, which is the only one that is published. */
    readonly revision: number;
    /** What changed and why, for the list of versions; empty for none. */
    readonly note: string;
    /** The shop's own day and half hour it goes live at; left out for now. */
    readonly at?: string | undefined;
}

export interface MenuPublishing {
    publish(signal: AbortSignal, input: PublishInput): Promise<PublishAnswer>;
}

/** What asking for the stored draft to be published came to, with the request that stands on it now. */
export type AskAnswer =
    | { readonly kind: 'left' | 'already'; readonly asked: AskedPublish | null }
    | { readonly kind: 'nothingToPublish' };

export interface PublishAsking {
    /** Leaves a request on the stored draft, unless one stands on it. */
    askPublish(signal: AbortSignal): Promise<AskAnswer>;
    /** Takes back the request this admin left; answers the one that still stands, which is someone else's. */
    takeBack(signal: AbortSignal): Promise<AskedPublish | null>;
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

export interface ProductQuery {
    readonly storeId: number;
    readonly source: string;
    readonly categoryId: number | null;
    readonly count: number;
}

export interface FilterQuery {
    readonly storeId: number;
    readonly categoryId: number;
    readonly attribute: string;
}

export interface BlockReading {
    products(query: ProductQuery, signal: AbortSignal): Promise<readonly string[]>;
    values(query: FilterQuery, signal: AbortSignal): Promise<readonly { label: string; count: number }[]>;
}

export interface CatalogueListing {
    /**
     * Every category and page of the shop a menu can lead to, named in one store view; rejects when the answer is no
     * catalogue.
     */
    of(storeId: number, signal: AbortSignal): Promise<Catalogue>;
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

/** The window of a frame, as the editor posts a message to it. */
export interface FrameWindow {
    /** Posts the message, which the browser delivers only while the frame shows a page of the origin named. */
    postMessage(message: unknown, targetOrigin: string): void;
}

export interface PictureChoosing {
    /**
     * Lets the person choose a picture in the shop's media gallery and answers the path of the file below the media
     * folder; answers null when nothing was chosen or the person left the screen, and rejects when the gallery cannot
     * be opened. `closed` is told as soon as the gallery is no longer open, since a gallery may close first and fetch
     * the file it answers afterwards.
     */
    choose(signal: AbortSignal, closed: () => void): Promise<string | null>;
}

/** What a picture of the media gallery is: its size in pixels and its weight in bytes. */
export interface PictureFile {
    readonly width: number;
    readonly height: number;
    readonly bytes: number;
}

export interface PictureFiles {
    /**
     * Reads the picture a path below the media folder names; answers null for a file a menu cannot show, and rejects
     * when the shop cannot be asked.
     */
    of(path: string, signal: AbortSignal): Promise<PictureFile | null>;
}

/** What is looked for among the icons of a set. */
export interface IconQuery {
    readonly set: string;
    /** Empty for every icon of the set. */
    readonly words: string;
    /** How many of the icons found to skip. */
    readonly from: number;
}

/** How many icons a set has for the words looked for. */
export interface IconSetFound {
    readonly code: string;
    readonly found: number;
}

/** A page of the icons found in one set. */
export interface FoundIcons {
    readonly look: IconLook;
    readonly icons: readonly DrawnIcon[];
    /** Every set the shop offers, for the same words. */
    readonly sets: readonly IconSetFound[];
}

/** One icon with what its set is drawn by. */
export interface NamedIcon {
    readonly look: IconLook;
    readonly icon: DrawnIcon;
}

export interface IconFinding {
    /** Finds a page of the icons of a set; rejects when the shop cannot be asked or does not offer the set. */
    find(query: IconQuery, signal: AbortSignal): Promise<FoundIcons>;
    /** Reads one icon; answers null when the set has none of that name, and rejects as a search does. */
    named(set: string, name: string, signal: AbortSignal): Promise<NamedIcon | null>;
}
