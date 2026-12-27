/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The preview region drawn the way a person meets it: the storefront's own render of the saved draft in a frame for
 * the store view the screen looks at, a new frame loaded out of sight after the draft saves and swapped in once it has
 * loaded, what it says while it is behind the screen or frozen, and what it says when the page cannot be shown.
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { useState } from 'preact/hooks';
import { act, cleanup, fireEvent, render, screen, type RenderResult } from '@testing-library/preact';
import { KitProvider, PageProvider } from '@hryvinskyi/admin-ui';
import type { FrameFinding, PreviewFrames } from 'Hryvinskyi_StorefrontPreviewAdminUi/preview-editor';
import { DRAFT_REVISION, editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { editorFacts, testKit, testPage } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { changed, drafted, saved } from '../../test/preview-fixtures.ts';
import type { DraftOnScreen, EditorEvent } from '../application/editor-state.ts';
import { chosenPreview, type StorePreview } from '../application/preview.ts';
import type { AddressAsk, PreviewAddressing } from '../application/view-as.ts';
import { PreviewRegion } from './PreviewRegion.tsx';
import { useViewAs } from './use-view-as.ts';
import { ViewAsRow } from './ViewAsRow.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

const PREVIEWS: readonly StorePreview[] = [
    { storeId: 1, address: ENGLISH },
    { storeId: 2, address: GERMAN },
];

/** How long a page may take to arrive before the region says that it did not come, in milliseconds. */
const LOAD_DEADLINE_MS = 30_000;

/** How long the page swapped in fades in over the one before it, which then leaves, in milliseconds. */
const SWAP_FADE_MS = 200;

/** The width of the screen the tests draw the storefront at. */
const SCREEN_WIDTH = 1024;

const UPDATING = worded('editor.preview.updating');
const BEHIND = worded('editor.preview.behind');

/** The frames of the stage in the order they stand in the page. */
const framesIn = (view: RenderResult): readonly HTMLIFrameElement[] => [...view.container.querySelectorAll('iframe')];

interface Drawn {
    readonly view: RenderResult;
    /** Looks at another store view, as the screen the region stands in does. */
    lookAt(storeId: number): void;
    /** Lets `ms` pass, which is when the waits that come due run. */
    advance(ms: number): void;
    /** What the frame will show once it has loaded. */
    shows(finding: FrameFinding): void;
    /** Puts the draft on the screen in the state `events` leave it in. */
    draft(...events: readonly EditorEvent[]): void;
    /** The newest frame: the one loading, else the one on the stage. */
    frame(): HTMLIFrameElement;
    /** The frame the person sees; null while none has loaded. */
    shown(): HTMLIFrameElement | null;
    /** The newest frame's page has loaded. */
    land(): void;
}

function drawn(previews: readonly StorePreview[] = PREVIEWS): Drawn {
    const time = fakeTime();
    let finding: FrameFinding = 'drawn';
    const frames: PreviewFrames = { read: (): FrameFinding => finding };
    // Which store view is being looked at belongs to the screen the region stands in, so the test holds it as that
    // screen does and hands it down.
    let look: (storeId: number) => void = (): void => undefined;
    const Screen = ({ draft }: { readonly draft: DraftOnScreen }) => {
        const [picked, pick] = useState<number | null>(null);
        look = pick;

        return (
            <PreviewRegion
                previews={previews}
                draft={draft}
                frames={frames}
                timers={time.timers}
                width={SCREEN_WIDTH}
                picked={picked}
            />
        );
    };
    const tree = (draft: DraftOnScreen) => (
        <KitProvider kit={testKit()}>
            <PageProvider page={testPage()}>
                <Screen draft={draft} />
            </PageProvider>
        </KitProvider>
    );
    const view = render(tree(drafted()));
    const frame = (): HTMLIFrameElement => {
        const found = framesIn(view).at(-1);
        assert.ok(found !== undefined, 'the region draws a frame');

        return found;
    };

    return {
        view,
        lookAt: (storeId: number): void => {
            act(() => look(storeId));
        },
        advance: (ms: number): void => {
            act(() => time.advance(ms));
        },
        shows: (next: FrameFinding): void => void (finding = next),
        draft: (...next: readonly EditorEvent[]): void => view.rerender(tree(drafted(...next))),
        frame,
        shown: (): HTMLIFrameElement | null => framesIn(view).find((one) => one.getAttribute('aria-hidden') !== 'true') ?? null,
        land: (): void => void fireEvent.load(frame()),
    };
}

describe('the store view the preview is drawn for', () => {
    it('is drawn from the address of the store view the screen looks at', () => {
        const preview = drawn();

        assert.equal(preview.frame().getAttribute('src'), ENGLISH, 'the first store view the menu serves is drawn first');
        preview.lookAt(2);

        assert.equal(preview.frame().getAttribute('src'), GERMAN, 'its own address, signed for that store view');
    });
});

describe('the preview after the draft saves', () => {
    const SAVES = [changed(3), { type: 'saveStarted' } as const, saved(DRAFT_REVISION + 1, 3)] as const;

    it('loads the saved draft out of sight as soon as the save lands, while the page before it stays on the stage', () => {
        const preview = drawn();
        preview.land();
        const before = preview.shown();
        assert.ok(before !== null, 'the first page is on the stage');
        assert.ok(screen.queryByText(UPDATING) === null, 'nothing is on its way');

        preview.draft(...SAVES);

        assert.ok(preview.shown() === before, 'the page before it is still the one on the stage');
        assert.ok(preview.frame() !== before, 'a frame of its own loads the saved draft, without waiting');
        assert.equal(preview.frame().getAttribute('aria-hidden'), 'true', 'out of sight and out of reach');
        const status = screen.getByText(UPDATING);
        assert.ok(status.closest('[aria-live="polite"]') !== null, 'the status is announced without interrupting');
        assert.ok(screen.getByText(BEHIND), 'the preview still says it is behind');
    });

    it('swaps in the very frame that loaded, stops saying it is behind, and lets the page before it go once it has faded', () => {
        const preview = drawn();
        preview.land();
        const before = preview.shown();
        preview.draft(...SAVES);
        const loaded = preview.frame();

        preview.land();

        assert.ok(preview.shown() === loaded, 'the frame that loaded is shown, not loaded again');
        assert.ok(screen.queryByText(UPDATING) === null);
        assert.ok(screen.queryByText(BEHIND) === null);
        assert.ok(framesIn(preview.view).some((one) => one === before), 'the page before it stays under it while it fades in');

        preview.advance(SWAP_FADE_MS);

        assert.deepEqual(framesIn(preview.view).map((one) => one.getAttribute('src')), [ENGLISH]);
        assert.ok(framesIn(preview.view)[0] === loaded);
    });

    it('takes the frame still loading off the page when a newer save lands, so only the newest is loaded', () => {
        const preview = drawn();
        preview.land();
        preview.draft(...SAVES);
        const dropped = preview.frame();

        preview.draft(...SAVES, changed(4), saved(DRAFT_REVISION + 2, 4));

        assert.equal(framesIn(preview.view).length, 2, 'the page on the stage and the newest one loading');
        assert.ok(framesIn(preview.view).every((one) => one !== dropped));
    });

    it('leaves the page before it on the stage, and says it was not updated, when the new one does not arrive in time', () => {
        const preview = drawn();
        preview.land();
        const before = preview.shown();
        preview.draft(...SAVES);

        preview.advance(LOAD_DEADLINE_MS);

        assert.ok(preview.shown() === before);
        assert.equal(framesIn(preview.view).length, 1, 'the frame that did not arrive is given up');
        assert.ok(screen.getByText(worded('editor.preview.notUpdated')));
        assert.ok(screen.queryByText(worded('editor.preview.refused')) === null, 'the stage is still shown');
    });
});

describe('what the preview says beside the screen', () => {
    const TREE = 'editor.preview.frozen.tree kids[0] %2 %3';
    const STALE = worded('editor.preview.frozen.stale');
    const FAILED = worded('editor.preview.frozen.failed');
    const EVERY_LINE = [BEHIND, TREE, STALE, FAILED];

    const standings: readonly (readonly [string, readonly EditorEvent[], string | null])[] = [
        ['a draft the preview shows as saved', [], null],
        ['a change not yet saved', [changed(3)], BEHIND],
        ['a save that landed and is not drawn yet', [changed(3), saved(DRAFT_REVISION + 1, 3)], BEHIND],
        ['a draft the engine will not read', [changed(3), { type: 'saveRefusedTree', path: 'kids[0]' }], TREE],
        ['a draft someone else saved', [changed(3), { type: 'saveStale' }], STALE],
        ['a save that failed as a request', [changed(3), { type: 'saveFailed', failure: { kind: 'network', reason: null } }], FAILED],
    ];

    for (const [what, events, line] of standings) {
        it(`${line === null ? 'says nothing for' : 'says how it stands for'} ${what}`, () => {
            drawn().draft(...events);

            for (const candidate of EVERY_LINE) {
                assert.equal(screen.queryByText(candidate) !== null, candidate === line, candidate);
            }
        });
    }
});

describe('a preview that cannot be shown', () => {
    it('says the mega menu is switched off, in the words of the store view that shows none', () => {
        const preview = drawn();
        preview.shows('switchedOff');

        preview.land();

        assert.ok(screen.getByText(worded('editor.preview.off')));
        assert.ok(screen.queryByText(worded('editor.preview.refused')) === null);
    });

    it('says the storefront would not show it here when the browser keeps the frame from this page', () => {
        const preview = drawn();
        preview.shows('unreadable');

        preview.land();

        assert.ok(screen.getByText(worded('editor.preview.refused')));
        assert.ok(screen.queryByText(worded('editor.preview.off')) === null);
    });

    it('says the same when no page arrives at all, once the wait for it is over', () => {
        const preview = drawn();

        preview.advance(LOAD_DEADLINE_MS - 1);
        assert.ok(screen.queryByText(worded('editor.preview.refused')) === null, 'a slow page is not a refused one');

        preview.advance(1);
        assert.ok(screen.getByText(worded('editor.preview.refused')));
    });

    it('says what the page on the stage shows until the next page is swapped in', () => {
        const preview = drawn();
        preview.shows('switchedOff');
        preview.land();

        preview.draft(changed(3), { type: 'saveStarted' }, saved(DRAFT_REVISION + 1, 3));
        assert.ok(screen.getByText(worded('editor.preview.off')), 'the page on the stage still shows no mega menu');

        preview.shows('drawn');
        preview.land();
        assert.ok(screen.queryByText(worded('editor.preview.off')) === null, 'the page swapped in shows one');
    });
});

/** Stands in for the browser's observer of an element's size: remembers what it was asked to watch and whether it ended. */
class RecordingObserver implements ResizeObserver {
    static readonly made: RecordingObserver[] = [];
    readonly watched: Element[] = [];
    disconnected = false;
    readonly #notify: ResizeObserverCallback;

    constructor(notify: ResizeObserverCallback) {
        this.#notify = notify;
        RecordingObserver.made.push(this);
    }

    observe(target: Element): void {
        this.watched.push(target);
    }

    unobserve(): void {}

    disconnect(): void {
        this.disconnected = true;
    }

    /** The browser telling the region that what it watches changed size. */
    notify(): void {
        this.#notify([], this);
    }
}

describe('the storefront drawn at a screen’s width and scaled to the stage', () => {
    const original = globalThis.ResizeObserver;

    beforeEach(() => {
        RecordingObserver.made.length = 0;
        globalThis.ResizeObserver = RecordingObserver;
    });

    afterEach(() => {
        globalThis.ResizeObserver = original;
    });

    /** The box the region holds its frames in, and a way to make it another width. */
    function stageOf(preview: Drawn): { readonly stage: HTMLElement; readonly resize: (width: number) => void } {
        const stage = preview.view.container.querySelector<HTMLElement>('.mega-menu-editor__stage');
        assert.ok(stage !== null, 'the region holds the frame in a box of its own');
        const observer = RecordingObserver.made.find((made) => made.watched.some((target) => target === stage));
        assert.ok(observer !== undefined, 'the region watches that box');

        return {
            stage,
            resize: (width: number): void => {
                Object.defineProperty(stage, 'clientWidth', { value: width, configurable: true });
                act(() => observer.notify());
            },
        };
    }

    it('lays the frame out at the screen’s width however narrow the stage is, so the theme draws that screen', () => {
        const preview = drawn();

        stageOf(preview).resize(700);

        assert.equal(preview.frame().style.width, `${String(SCREEN_WIDTH)}px`);
    });

    it('scales the frame to the stage and says by how much under it, following the stage as it changes width', () => {
        const preview = drawn();
        const stage = stageOf(preview);

        stage.resize(826);
        assert.equal(stage.stage.style.height, '516px');
        assert.equal(preview.frame().style.height, '640px');
        assert.match(preview.frame().style.transform, /scale\(0\.80664/);
        assert.ok(screen.getByText(`editor.preview.size ${String(SCREEN_WIDTH)} 81 %3`));

        stage.resize(512);
        assert.equal(stage.stage.style.height, '320px');
        assert.match(preview.frame().style.transform, /scale\(0\.5\)/, 'the admin menu collapsing or the window resizing is followed');
        assert.ok(screen.getByText(`editor.preview.size ${String(SCREEN_WIDTH)} 50 %3`));

        stage.resize(SCREEN_WIDTH);
        assert.equal(stage.stage.style.height, '640px');
    });

    it('stops watching the stage when the region goes', () => {
        const preview = drawn();
        stageOf(preview);
        assert.ok(RecordingObserver.made.every((made) => !made.disconnected), 'it watches while the region is on the screen');

        preview.view.unmount();

        assert.ok(RecordingObserver.made.length > 0 && RecordingObserver.made.every((made) => made.disconnected));
    });
});

/** What the server signs for a visit, in these tests: an address that carries the visit's own facts. */
const signedFor = (ask: AddressAsk): string =>
    `https://shop.test/en/mega_menu/preview/index/?store=${String(ask.storeId)}&group=${String(ask.groupId)}&day=${ask.day}&page=${ask.page}&sig=z9`;

interface DrawnAsAVisit {
    /** Every visit the screen asked the server to sign, in order. */
    readonly asked: AddressAsk[];
    /** Looks at another store view, as the screen the region stands in does. */
    lookAt(storeId: number): void;
    frame(): HTMLIFrameElement;
}

/** The region with the row that chooses the visit above it, held by a screen the way the editor holds them. */
async function drawnAsAVisit(): Promise<DrawnAsAVisit> {
    const time = fakeTime();
    const asked: AddressAsk[] = [];
    const addressing: PreviewAddressing = {
        addressOf: (ask: AddressAsk): Promise<string | null> => {
            asked.push(ask);

            return Promise.resolve(signedFor(ask));
        },
    };
    const facts = editorFacts(editorData());
    const logger = { error: (): void => undefined };
    const frames: PreviewFrames = { read: (): FrameFinding => 'drawn' };
    let look: (storeId: number) => void = (): void => undefined;
    const Screen = () => {
        const [picked, pick] = useState<number | null>(null);
        look = pick;
        const viewAs = useViewAs(facts, chosenPreview(PREVIEWS, picked)?.storeId ?? null, addressing, logger);

        return (
            <PreviewRegion
                previews={PREVIEWS}
                draft={drafted()}
                frames={frames}
                timers={time.timers}
                picked={picked}
                width={SCREEN_WIDTH}
                view={viewAs.viewed}
                controls={<ViewAsRow groups={facts.customerGroups} pages={viewAs.pages} viewAs={viewAs} />}
            />
        );
    };
    const view = render(
        <KitProvider kit={testKit()}>
            <PageProvider page={testPage()}>
                <Screen />
            </PageProvider>
        </KitProvider>
    );

    return {
        asked,
        lookAt: (storeId: number): void => {
            act(() => look(storeId));
        },
        frame: (): HTMLIFrameElement => {
            const found = framesIn(view).at(-1);
            assert.ok(found !== undefined, 'the region draws a frame');

            return found;
        },
    };
}

/** Lets the answers on their way reach the screen. */
const answered = (): Promise<void> => act(async () => {
    await Promise.resolve();
    await Promise.resolve();
});

const START: AddressAsk = { storeId: 1, groupId: 0, day: '2026-12-10', page: 'home' };

describe('the visit the preview is drawn for', () => {
    it('starts as the document’s own address, with no question asked of the server and nothing to reset', async () => {
        const preview = await drawnAsAVisit();

        assert.equal(preview.frame().getAttribute('src'), ENGLISH);
        assert.deepEqual(preview.asked, []);
        assert.ok(screen.queryByRole('button', { name: worded('editor.viewAs.reset') }) === null);
    });

    const changes: readonly (readonly [string, () => void, AddressAsk])[] = [
        [
            'the customer group',
            () => fireEvent.change(screen.getByRole('combobox', { name: worded('editor.viewAs.group') }), { target: { value: '2' } }),
            { ...START, groupId: 2 },
        ],
        [
            'the page',
            () => fireEvent.change(screen.getByRole('combobox', { name: worded('editor.viewAs.page') }), { target: { value: 'cart' } }),
            { ...START, page: 'cart' },
        ],
        [
            'the day',
            () => fireEvent.input(screen.getByLabelText(worded('editor.viewAs.day')), { target: { value: '2026-12-27' } }),
            { ...START, day: '2026-12-27' },
        ],
    ];

    for (const [what, change, ask] of changes) {
        it(`draws the frame again at the address the server signed for it when ${what} changes`, async () => {
            const preview = await drawnAsAVisit();

            change();
            await answered();

            assert.deepEqual(preview.asked, [ask]);
            assert.equal(preview.frame().getAttribute('src'), signedFor(ask));
        });
    }

    it('goes back to the document’s own address when Reset is pressed, and offers no Reset after', async () => {
        const preview = await drawnAsAVisit();
        fireEvent.change(screen.getByRole('combobox', { name: worded('editor.viewAs.group') }), { target: { value: '2' } });
        await answered();

        fireEvent.click(screen.getByRole('button', { name: worded('editor.viewAs.reset') }));
        await answered();

        assert.equal(preview.frame().getAttribute('src'), ENGLISH);
        assert.ok(screen.queryByRole('button', { name: worded('editor.viewAs.reset') }) === null);
        assert.equal(preview.asked.length, 1, 'the start needs no question');
    });

    it('keeps the group and the day when another store view is looked at', async () => {
        const preview = await drawnAsAVisit();
        fireEvent.change(screen.getByRole('combobox', { name: worded('editor.viewAs.group') }), { target: { value: '2' } });
        fireEvent.input(screen.getByLabelText(worded('editor.viewAs.day')), { target: { value: '2026-12-27' } });
        await answered();

        preview.lookAt(2);
        await answered();

        const ask = { storeId: 2, groupId: 2, day: '2026-12-27', page: 'home' };
        assert.deepEqual(preview.asked.at(-1), ask);
        assert.equal(preview.frame().getAttribute('src'), signedFor(ask));
    });
});
