/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The preview region drawn the way a person meets it: the storefront's own render of the saved draft in a frame for
 * the store view picked above it, a frame that is drawn again after the draft saves, what it says while it is behind
 * the screen or frozen, and what it says when the page cannot be shown, which is three different things.
 */
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { useState } from 'preact/hooks';
import { act, cleanup, fireEvent, render, screen, type RenderResult } from '@testing-library/preact';
import { KitProvider, PageProvider } from '@hryvinskyi/admin-ui';
import { DRAFT_REVISION, EDITOR_STORES, editorWording } from '../../test/editor-document-fixtures.ts';
import { testKit, testPage } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { changed, drafted, saved } from '../../test/preview-fixtures.ts';
import type { DraftOnScreen, EditorEvent } from '../application/editor-state.ts';
import type { FrameFinding, PreviewFrames } from '../application/ports.ts';
import { LOAD_DEADLINE_MS, RELOAD_AFTER_MS, type StorePreview } from '../application/preview.ts';
import { PreviewRegion } from './PreviewRegion.tsx';

afterEach(cleanup);

const worded = (key: string): string => editorWording(key);

const ENGLISH = 'https://shop.test/en/mega_menu/preview/index/?menu=7&store=1&sig=a1';
const GERMAN = 'https://shop.test/de/mega_menu/preview/index/?menu=7&store=2&sig=b2';

const PREVIEWS: readonly StorePreview[] = [
    { storeId: 1, address: ENGLISH },
    { storeId: 2, address: GERMAN },
];

interface Drawn {
    readonly view: RenderResult;
    /** Lets `ms` pass, which is when the waits that come due run. */
    advance(ms: number): void;
    /** What the frame will show once it has loaded. */
    shows(finding: FrameFinding): void;
    /** Puts the draft on the screen in the state `events` leave it in. */
    draft(...events: readonly EditorEvent[]): void;
    frame(): HTMLIFrameElement;
}

function drawn(previews: readonly StorePreview[] = PREVIEWS): Drawn {
    const time = fakeTime();
    let finding: FrameFinding = 'drawn';
    const frames: PreviewFrames = { read: (): FrameFinding => finding };
    // Which store view is being looked at belongs to the screen the region stands in, so the test holds it as that
    // screen does and hands it down.
    const Screen = ({ draft }: { readonly draft: DraftOnScreen }) => {
        const [picked, pick] = useState<number | null>(null);

        return (
            <PreviewRegion
                previews={previews}
                stores={EDITOR_STORES}
                draft={draft}
                frames={frames}
                timers={time.timers}
                picked={picked}
                onPick={pick}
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
        const found = view.container.querySelector('iframe');
        assert.ok(found !== null, 'the region draws a frame');

        return found;
    };

    return {
        view,
        advance: (ms: number): void => {
            act(() => time.advance(ms));
        },
        shows: (next: FrameFinding): void => void (finding = next),
        draft: (...next: readonly EditorEvent[]): void => view.rerender(tree(drafted(...next))),
        frame,
    };
}

describe('the store view the preview is drawn for', () => {
    it('is drawn from the address of the one picked, offering only the store views that have a preview', () => {
        const preview = drawn();

        assert.equal(preview.frame().getAttribute('src'), ENGLISH, 'the first store view the menu serves is drawn first');
        const picker = screen.getByRole('combobox', { name: worded('editor.preview.store') });
        assert.deepEqual(
            [...picker.querySelectorAll('option')].map((option) => option.textContent),
            ['English', 'Deutsch'],
        );

        fireEvent.change(picker, { target: { value: '2' } });

        assert.equal(preview.frame().getAttribute('src'), GERMAN, 'its own address, signed for that store view');
    });
});

describe('the preview after the draft saves', () => {
    const SAVES = [changed(3), { type: 'saveStarted' } as const, saved(DRAFT_REVISION + 1, 3)] as const;

    it('is drawn again once the saved draft has been left alone for a moment', () => {
        const preview = drawn();
        const first = preview.frame();

        preview.draft(...SAVES);
        preview.advance(RELOAD_AFTER_MS - 1);
        assert.ok(preview.frame() === first, 'not yet: a save may be followed at once by another');

        preview.advance(1);
        assert.ok(preview.frame() !== first, 'the frame was drawn again');
        assert.equal(preview.frame().getAttribute('src'), ENGLISH);
    });

    it('is drawn once for a burst of saves, the wait starting again with each', () => {
        const preview = drawn();
        const first = preview.frame();

        preview.draft(...SAVES);
        preview.advance(RELOAD_AFTER_MS - 1);
        preview.draft(changed(3), saved(DRAFT_REVISION + 1, 3), changed(4), saved(DRAFT_REVISION + 2, 4));
        preview.advance(RELOAD_AFTER_MS - 1);
        assert.ok(preview.frame() === first, 'the second save restarted the wait');

        preview.advance(1);
        const second = preview.frame();
        assert.ok(second !== first, 'the frame was drawn again');
        preview.advance(10 * RELOAD_AFTER_MS);
        assert.ok(preview.frame() === second, 'and nothing is left waiting to draw it a third time');
    });
});

describe('what the preview says beside the screen', () => {
    const BEHIND = worded('editor.preview.behind');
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

        fireEvent.load(preview.frame());

        assert.ok(screen.getByText(worded('editor.preview.off')));
        assert.ok(screen.queryByText(worded('editor.preview.refused')) === null);
    });

    it('says the storefront would not show it here when the browser keeps the frame from this page', () => {
        const preview = drawn();
        preview.shows('unreadable');

        fireEvent.load(preview.frame());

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

    it('says nothing for a page drawn, and nothing about a page a reload has since replaced', () => {
        const preview = drawn();
        fireEvent.load(preview.frame());
        assert.ok(screen.queryByText(worded('editor.preview.off')) === null);

        preview.shows('switchedOff');
        fireEvent.load(preview.frame());
        assert.ok(screen.getByText(worded('editor.preview.off')));

        preview.draft(changed(3), { type: 'saveStarted' }, saved(DRAFT_REVISION + 1, 3));
        preview.advance(RELOAD_AFTER_MS);
        assert.ok(screen.queryByText(worded('editor.preview.off')) === null, 'the new page has said nothing yet');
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

describe('the storefront drawn at a desktop width and scaled to the column', () => {
    const original = globalThis.ResizeObserver;

    beforeEach(() => {
        RecordingObserver.made.length = 0;
        globalThis.ResizeObserver = RecordingObserver;
    });

    afterEach(() => {
        globalThis.ResizeObserver = original;
    });

    /** The box the region holds its frame in, and the column that box is as wide as. */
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

    it('lays the frame out at a desktop width however narrow the column is, so the theme draws its bar and not its drawer', () => {
        const preview = drawn();

        stageOf(preview).resize(700);

        assert.equal(preview.frame().style.width, '1280px');
    });

    it('scales the frame to the column and gives its box the scaled height, following the column as it changes width', () => {
        const preview = drawn();
        const column = stageOf(preview);

        column.resize(640);
        assert.equal(preview.frame().style.transform, 'scale(0.5)');
        assert.equal(column.stage.style.height, '360px', 'nothing is left under the frame and nothing below it is pushed off');

        column.resize(960);
        assert.equal(preview.frame().style.transform, 'scale(0.75)', 'the admin menu collapsing or the window resizing is followed');
        assert.equal(column.stage.style.height, '540px');
    });

    it('stops watching the column when the region goes', () => {
        const preview = drawn();
        stageOf(preview);
        assert.ok(RecordingObserver.made.every((made) => !made.disconnected), 'it watches while the region is on the screen');

        preview.view.unmount();

        assert.ok(RecordingObserver.made.length > 0 && RecordingObserver.made.every((made) => made.disconnected));
    });
});
