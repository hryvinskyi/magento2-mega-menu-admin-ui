/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's island for tests: drawn from the page document the server prints, inside the providers the page gives
 * it, with every phrase of the page worded as its own key followed by its first three placeholders, and an admin in
 * British English. Reading the draft waits until the test answers it; saving, counting the changes of a version and
 * publishing record what they were asked and answer only when the test says so.
 */
import type { ComponentChildren } from 'preact';
import { fireEvent, render, screen, within, type RenderResult } from '@testing-library/preact';
import { createTranslator, KitProvider, PageProvider, type Kit, type Logger, type Page } from '@hryvinskyi/admin-ui';
import { windowMessages, type FrameFinding, type PreviewFrames } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { parseEditorDocument, type EditorFacts } from '../editor/adapters/editor-document.ts';
import type {
    BlockReading,
    GroupViewing,
    CatalogueListing,
    ChangeCounting,
    DraftContent,
    DraftLoading,
    DraftSaving,
    FoundPage,
    LoadedDraft,
    MenuPublishing,
    PublishAnswer,
    PublishInput,
    SaveAnswer,
    ThingSearching,
} from '../editor/application/ports.ts';
import type { DisplayRulePorts } from '../editor/application/display-rules.ts';
import type { PreviewAddressing, RuleSeeing } from '../editor/application/view-as.ts';
import type { MenuDesign } from '../editor/domain/menu-design.ts';
import type { Placement } from '../editor/domain/placement.ts';
import type { Tree } from '../editor/domain/tree.ts';
import { EditorIsland, type EditorIslandProps } from '../editor/ui/EditorIsland.tsx';
import { DRAFT_REVISION, editorDocument, editorPhrases, loadedBase } from './editor-document-fixtures.ts';
import { startingDesign, startingPlacement } from './draft-fixtures.ts';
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

/** Reveal the children a test works with through the row's own control. */
export function expandRow(id: string): void {
    const row = screen.getAllByRole('treeitem').find(item => item.dataset['partId'] === id);
    if (!row) {
        throw new Error('No tree row for ' + id);
    }
    fireEvent.click(within(row).getByRole('button', { name: /editor\.tree\.expand/ }));
}

/** One save the screen sent. */
export interface SentSave {
    readonly tree: Tree;
    readonly design: MenuDesign;
    readonly placement: Placement;
    readonly revision: number;
}

/**
 * What a draft is read with beside its tree; the fixtures' starting Design and placement, and no change against what
 * is live, when a test says nothing.
 */
export interface ReadWith {
    readonly baseKey?: string;
    readonly design?: MenuDesign;
    readonly placement?: Placement;
    readonly changed?: number;
}

export interface DrawnEditor extends RenderResult {
    readonly time: FakeTime;
    /** Answers the reading on its way with a draft. */
    read(tree: Tree, revision?: number, settings?: ReadWith): Promise<void>;
    /** Fails the reading on its way. */
    failRead(error: unknown): Promise<void>;
    /** How many times the draft was read. */
    reads(): number;
    /** The version each reading asked for, in order. */
    readonly readVersions: readonly (number | null)[];
    /** Every save sent, in order. */
    readonly saves: readonly SentSave[];
    /** Answers the save on its way. */
    answerSave(answer: SaveAnswer): Promise<void>;
    /** Fails the save on its way as a request. */
    failSave(error: unknown): Promise<void>;
    /** The version each count of changes asked about, in order. */
    readonly counted: readonly number[];
    /** Answers the count of changes on its way. */
    answerCount(changed: number): Promise<void>;
    /** How many times the menu was asked to be published. */
    publishes(): number;
    /** What each publish named: the reviewed revision, the note, and the time it was set for. */
    readonly published: readonly PublishInput[];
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

/** What the server is asked about the visit the preview is drawn for; the island offers no such choice without it. */
export interface ViewAsPorts {
    readonly campaigns?: EditorIslandProps['campaigns'];
    readonly cancelPublish?: EditorIslandProps['cancelPublish'];
    /** Leaves the request to publish, and takes it back; nobody asks in a test that gives none. */
    readonly asking?: EditorIslandProps['asking'];
    readonly catalogue?: CatalogueListing;
    readonly blocks?: BlockReading;
    readonly viewingGroups?: GroupViewing;
    readonly keeping?: EditorIslandProps['keeping'];
    readonly checking?: EditorIslandProps['checking'];
    readonly onDrawn?: EditorIslandProps['onDrawn'];
    readonly addressing?: PreviewAddressing;
    readonly seeing?: RuleSeeing;
    /** What editing a display rule takes; the island offers no rule editing without it. */
    readonly rules?: DisplayRulePorts;
    /** What the shop's search answers; nothing is ever found without it. */
    readonly searching?: ThingSearching;
}

/** The editor's island drawn from the page's data, as the server prints it. */
export function drawEditor(data: unknown, viewAs: ViewAsPorts = {}): DrawnEditor {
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
    const readVersions: (number | null)[] = [];
    const counting: Waiter<number>[] = [];
    const counted: number[] = [];
    const saving: Waiter<SaveAnswer>[] = [];
    const saves: SentSave[] = [];
    const publishing: Waiter<PublishAnswer>[] = [];
    let reads = 0;
    const published: PublishInput[] = [];
    const loading: DraftLoading = {
        read: (_signal: AbortSignal, version?: number): Promise<LoadedDraft> => {
            reads += 1;
            readVersions.push(version ?? null);

            return new Promise<LoadedDraft>((resolve, reject) => void reading.push({ resolve, reject }));
        },
    };
    const writing: DraftSaving = {
        save: (content: DraftContent, revision: number): Promise<SaveAnswer> => {
            saves.push({ ...content, revision });

            return new Promise<SaveAnswer>((resolve, reject) => void saving.push({ resolve, reject }));
        },
    };
    const counter: ChangeCounting = {
        count: (version: number): Promise<number> => {
            counted.push(version);

            return new Promise<number>((resolve, reject) => void counting.push({ resolve, reject }));
        },
    };
    const publisher: MenuPublishing = {
        publish: (_signal: AbortSignal, input: PublishInput): Promise<PublishAnswer> => {
            published.push(input);

            return new Promise<PublishAnswer>((resolve, reject) => void publishing.push({ resolve, reject }));
        },
    };
    const searching: ThingSearching = viewAs.searching ?? {
        find: (): Promise<FoundPage> => Promise.resolve({ things: [], more: false }),
    };
    let found: FrameFinding = 'drawn';
    const refused = (): Promise<never> => Promise.reject(new Error('This test answers no request to publish'));
    const frames: PreviewFrames = { read: (): FrameFinding => found };
    const time = fakeTime();
    const document = parseEditorDocument(editorDocument(data, editorPhrases()));
    const result = render(
        <KitProvider kit={testKit()}>
            <EditorIsland
                document={document}
                loading={loading}
                saving={writing}
                campaigns={viewAs.campaigns}
                cancelPublish={viewAs.cancelPublish}
                asking={viewAs.asking ?? { askPublish: refused, takeBack: refused }}
                publishing={publisher}
                counting={counter}
                searching={searching}
                catalogue={viewAs.catalogue}
                blocks={viewAs.blocks}
                viewingGroups={viewAs.viewingGroups}
                frames={frames}
                keeping={viewAs.keeping}
                checking={viewAs.checking}
                onDrawn={viewAs.onDrawn}
                messages={windowMessages(window)}
                addressing={viewAs.addressing ?? null}
                seeing={viewAs.seeing ?? null}
                rules={viewAs.rules ?? null}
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
        readVersions,
        counted,
        reads: (): number => reads,
        publishes: (): number => published.length,
        published,
        frameShows: (finding: FrameFinding): void => void (found = finding),
        async read(tree: Tree, revision = DRAFT_REVISION, settings: ReadWith = {}): Promise<void> {
            take(reading, 'reading').resolve({
                ...loadedBase, baseKey: settings.baseKey ?? loadedBase.baseKey,
                tree,
                design: settings.design ?? startingDesign(),
                placement: settings.placement ?? startingPlacement(),
                revision,
                changed: settings.changed ?? 0,
            });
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
        async failSave(error: unknown): Promise<void> {
            take(saving, 'save').reject(error);
            await settled();
        },
        async answerCount(changed: number): Promise<void> {
            take(counting, 'count of changes').resolve(changed);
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
