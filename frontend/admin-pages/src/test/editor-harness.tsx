/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's island for tests: drawn from the page document the server prints, inside the providers the page gives
 * it, with every phrase of the page worded as its own key followed by its first three placeholders, and an admin in
 * British English. Reading the draft waits until the test answers it; saving and publishing record what they were
 * asked and answer only when the test says so.
 */
import type { ComponentChildren } from 'preact';
import { render, type RenderResult } from '@testing-library/preact';
import { createTranslator, KitProvider, PageProvider, type Kit, type Logger, type Page } from '@hryvinskyi/admin-ui';
import { parseEditorDocument, type EditorFacts } from '../editor/adapters/editor-document.ts';
import { windowMessages } from '../editor/adapters/preview.ts';
import type {
    DraftLoading,
    DraftSaving,
    FoundPage,
    FrameFinding,
    LoadedDraft,
    MenuPublishing,
    PreviewFrames,
    PublishAnswer,
    SaveAnswer,
    ThingSearching,
} from '../editor/application/ports.ts';
import type { Tree } from '../editor/domain/tree.ts';
import { EditorIsland } from '../editor/ui/EditorIsland.tsx';
import { DRAFT_REVISION, editorDocument, editorPhrases } from './editor-document-fixtures.ts';
import { fakeTime, type FakeTime } from './fake-time.ts';

export const LOCALE = 'en_GB';

/** The kit as a test provides it: its own phrases read as their keys, bar the one every failed card offers. */
export function testKit(): Kit {
    return {
        locale: LOCALE,
        translator: createTranslator({
            locale: LOCALE,
            phrases: new Map([['kit.state.retry', 'Try again']]),
            onMissing: () => undefined,
        }),
    };
}

/** The page as a test words it: every phrase of the editor read as its own key, and no screen to link to. */
export function testPage(missing: Set<string> = new Set<string>()): Page {
    return {
        translator: createTranslator({
            locale: LOCALE,
            phrases: new Map(Object.entries(editorPhrases())),
            onMissing: (key: string): void => void missing.add(key),
        }),
        link: (): string | null => null,
    };
}

/** One of the editor's own parts, drawn inside the providers the page gives it. */
export const drawInPage = (children: ComponentChildren, missing?: Set<string>): RenderResult => render(
    <KitProvider kit={testKit()}>
        <PageProvider page={testPage(missing)}>{children}</PageProvider>
    </KitProvider>,
);

/** What the island reads out of the page's document for the shop's data. */
export const editorFacts = (data: unknown): EditorFacts =>
    parseEditorDocument(editorDocument(data, editorPhrases())).data;

/** One save the screen sent. */
export interface SentSave {
    readonly tree: Tree;
    readonly revision: number;
}

export interface DrawnEditor extends RenderResult {
    readonly time: FakeTime;
    /** Answers the reading on its way with a draft. */
    read(tree: Tree, revision?: number): Promise<void>;
    /** Fails the reading on its way. */
    failRead(error: unknown): Promise<void>;
    /** How many times the draft was read. */
    reads(): number;
    /** Every save sent, in order. */
    readonly saves: readonly SentSave[];
    /** Answers the save on its way. */
    answerSave(answer: SaveAnswer): Promise<void>;
    /** How many times the menu was asked to be published. */
    publishes(): number;
    /** Answers the publish on its way. */
    answerPublish(answer: PublishAnswer): Promise<void>;
    /** Fails the publish on its way as a request. */
    failPublish(error: unknown): Promise<void>;
    /** What the preview's frame will show once it has loaded. */
    frameShows(finding: FrameFinding): void;
    /** What the island logged as a fault. */
    readonly errors: readonly string[];
    /** The phrases the island asked for that the page does not ship. */
    readonly missing: ReadonlySet<string>;
}

interface Waiter<T> {
    resolve(value: T): void;
    reject(error: unknown): void;
}

/** Lets every pending answer reach the screen. */
const settled = async (): Promise<void> => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
};

/** The editor's island drawn from the page's data, as the server prints it. */
export function drawEditor(data: unknown): DrawnEditor {
    const errors: string[] = [];
    const missing = new Set<string>();
    const logger: Logger = {
        error: (message: string): void => {
            const key = /no phrase "([^"]+)"/.exec(message)?.[1];
            if (key === undefined) {
                errors.push(message);
            } else {
                missing.add(key);
            }
        },
    };
    const reading: Waiter<LoadedDraft>[] = [];
    const saving: Waiter<SaveAnswer>[] = [];
    const saves: SentSave[] = [];
    const publishing: Waiter<PublishAnswer>[] = [];
    let reads = 0;
    let publishes = 0;
    const loading: DraftLoading = {
        read: (): Promise<LoadedDraft> => {
            reads += 1;

            return new Promise<LoadedDraft>((resolve, reject) => void reading.push({ resolve, reject }));
        },
    };
    const writing: DraftSaving = {
        save: (tree: Tree, revision: number): Promise<SaveAnswer> => {
            saves.push({ tree, revision });

            return new Promise<SaveAnswer>((resolve, reject) => void saving.push({ resolve, reject }));
        },
    };
    const publisher: MenuPublishing = {
        publish: (): Promise<PublishAnswer> => {
            publishes += 1;

            return new Promise<PublishAnswer>((resolve, reject) => void publishing.push({ resolve, reject }));
        },
    };
    const searching: ThingSearching = {
        find: (): Promise<FoundPage> => Promise.resolve({ things: [], more: false }),
    };
    let found: FrameFinding = 'drawn';
    const frames: PreviewFrames = { read: (): FrameFinding => found };
    const time = fakeTime();
    const document = parseEditorDocument(editorDocument(data, editorPhrases()));
    const result = render(
        <KitProvider kit={testKit()}>
            <EditorIsland
                document={document}
                loading={loading}
                saving={writing}
                publishing={publisher}
                searching={searching}
                frames={frames}
                messages={windowMessages(window)}
                timers={time.timers}
                clock={time.clock}
                logger={logger}
            />
        </KitProvider>,
    );

    const take = <T, >(waiters: Waiter<T>[], what: string): Waiter<T> => {
        const waiter = waiters.shift();
        if (waiter === undefined) {
            throw new Error(`No ${what} is waiting`);
        }

        return waiter;
    };

    return {
        ...result,
        time,
        errors,
        missing,
        saves,
        reads: (): number => reads,
        publishes: (): number => publishes,
        frameShows: (finding: FrameFinding): void => void (found = finding),
        async read(tree: Tree, revision = DRAFT_REVISION): Promise<void> {
            take(reading, 'reading').resolve({ tree, revision });
            await settled();
        },
        async failRead(error: unknown): Promise<void> {
            take(reading, 'reading').reject(error);
            await settled();
        },
        async answerSave(answer: SaveAnswer): Promise<void> {
            take(saving, 'save').resolve(answer);
            await settled();
        },
        async answerPublish(answer: PublishAnswer): Promise<void> {
            take(publishing, 'publish').resolve(answer);
            await settled();
        },
        async failPublish(error: unknown): Promise<void> {
            take(publishing, 'publish').reject(error);
            await settled();
        },
    };
}
