/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The draft saving itself while a person works, so that nothing is lost and nobody has to remember to save.
 *
 * - **A burst of changes is one save.** Each change starts the wait again, and the save goes out once the person has
 *   stopped for `SAVE_AFTER_MS`, carrying everything they did.
 * - **One save is on its way at a time.** A wait that comes due while a save is out sends nothing; the save that is
 *   out answers first, and the change made meanwhile is carried by the next one — which is why a save that turns out
 *   to be behind the screen starts the wait again by itself, accepted, refused or failed.
 * - **The revision travels with the tree.** The save names the revision the draft was read at, and the revision an
 *   accepted save answers is the one the next save names, so a person saves all afternoon without reloading.
 * - **A save carries the whole draft.** The tree, the Design and the placement travel together, and a change of any of
 *   them starts the wait; what an accepted save carried is what the screen counts as saved.
 * - **A refusal waits for the next change.** The engine will not read what is on the screen — the tree, the Design
 *   or the placement — so sending it again would be refused again; the person mends it and that change saves.
 * - **A person may ask for the save now.** The same save goes out at once instead of at the end of the wait, which
 *   is how a draft becomes one the shop has without waiting for it. A save already on its way is not doubled, and a
 *   draft the shop already has sends nothing.
 * - **A draft someone else has saved ends the saving for good.** Nothing starts it again — not a change, not a wait
 *   already running — because the only way on is to read the menu again, which the screen offers and the person
 *   decides. Saving over their version is not this screen's to do.
 *
 * The waiting and the clock are ports: a test moves time by hand, and nothing here reads the browser's.
 */
import { isAnsweredRefusal, failureOf } from '@hryvinskyi/admin-ui';
import {
    autosaveStopped,
    draftOf,
    unsaved,
    type DraftOnScreen,
    type EditorEvent,
    type EditorState,
} from './editor-state.ts';
import type { Tree } from '../domain/tree.ts';
import type { DraftSaving, SaveAnswer } from './ports.ts';

/** How long after the last change the draft is saved, in milliseconds. */
export const SAVE_AFTER_MS = 1_200;

/** A wait of a given length, which can be given up on. */
export interface Timers {
    /** Runs `run` once `ms` have passed; the answer gives the wait up. */
    after(ms: number, run: () => void): () => void;
}

/** The moment it is now, in milliseconds since the epoch. */
export interface Clock {
    now(): number;
}

export interface AutosaveDeps {
    readonly explicitOnly?: boolean;
    readonly saving: DraftSaving;
    readonly timers: Timers;
    readonly clock: Clock;
    readonly dispatch: (event: EditorEvent) => void;
    /** Where the screen stands now, read when a wait comes due rather than when it was started. */
    readonly state: () => EditorState;
    /** Told every fault of a save; an answered refusal is an outcome, not a fault. */
    readonly report: (error: unknown) => void;
    /**
     * Names the place of the menu the engine refused, as the person knows it: the path the engine names it by, read in
     * the tree that was sent.
     */
    readonly whereIs: (path: string, tree: Tree) => string;
}

export interface Autosave {
    /** The tree, the Design or the placement changed: save the draft once the person stops changing it. */
    changed(): void;
    /** Save what is on the screen now, without waiting for the person to stop. */
    saveNow(): void;
    /** Nothing more is saved and nothing more waits: the screen is going away. */
    cancel(): void;
}

export function createAutosave(deps: AutosaveDeps): Autosave {
    const controller = new AbortController();
    let giveUpWait: (() => void) | null = null;
    let onItsWay = false;

    const stopped = (): boolean => {
        const draft = draftOf(deps.state());

        return draft === null || autosaveStopped(draft);
    };

    const wait = (): void => {
        if (deps.explicitOnly || controller.signal.aborted) return;
        giveUpWait?.();
        giveUpWait = deps.timers.after(SAVE_AFTER_MS, () => {
            giveUpWait = null;
            void send(false);
        });
    };

    /** What the screen does with each answer. */
    const answers: {
        readonly [K in SaveAnswer['kind']]: (answer: SaveAnswer<K>, sent: DraftOnScreen, asked: boolean) => void;
    } = {
        saved: (answer, sent, asked) => {
            deps.dispatch({
                type: 'saved',
                revision: answer.revision,
                savedTree: sent.tree.revision,
                savedDesign: sent.design,
                savedPlacement: sent.placement,
                headers: answer.headers,
                at: deps.clock.now(),
                asked,
            });
        },
        refusedTree: (answer, sent) => {
            deps.dispatch({ type: 'saveRefusedTree', path: deps.whereIs(answer.path, sent.tree) });
        },
        refusedDesign: (answer) => {
            deps.dispatch({ type: 'saveRefusedDesign', path: answer.path });
        },
        refusedPlacement: (answer) => {
            deps.dispatch({ type: 'saveRefusedPlacement', path: answer.path });
        },
        stale: () => {
            deps.dispatch({ type: 'saveStale' });
        },
    };

    const answered = <K extends SaveAnswer['kind']>(answer: SaveAnswer<K>, sent: DraftOnScreen, asked: boolean): void =>
        answers[answer.kind](answer, sent, asked);

    /** Whether the person changed the menu while the save of `sent` was on its way, whatever became of that save. */
    const changedSince = (sent: DraftOnScreen, now: DraftOnScreen): boolean => unsaved({
        ...now, saved: sent.tree.revision, savedDesign: sent.design, savedPlacement: sent.placement,
    });

    /** Sends what is on the screen; `asked` says whether the person asked for this save rather than the wait. */
    async function send(asked: boolean): Promise<void> {
        const draft = draftOf(deps.state());
        if (onItsWay || draft === null || autosaveStopped(draft) || !unsaved(draft)) {
            return;
        }
        onItsWay = true;
        deps.dispatch({ type: 'saveStarted' });
        try {
            const content = { tree: draft.tree, design: draft.design, placement: draft.placement };
            const answer = await deps.saving.save(content, draft.revision, controller.signal);
            if (controller.signal.aborted) return;
            answered(answer, draft, asked);
        } catch (error) {
            if (controller.signal.aborted) {
                return;
            }
            if (!isAnsweredRefusal(error)) {
                deps.report(error);
            }
            deps.dispatch({ type: 'saveFailed', failure: failureOf(error) });
        } finally {
            onItsWay = false;
        }
        const after = draftOf(deps.state());
        if (after !== null && !autosaveStopped(after) && unsaved(after) && changedSince(draft, after)) {
            wait();
        }
    }

    return Object.freeze({
        changed(): void {
            if (stopped()) {
                return;
            }
            wait();
        },
        saveNow(): void {
            if (stopped()) {
                return;
            }
            giveUpWait?.();
            giveUpWait = null;
            void send(true);
        },
        cancel(): void {
            giveUpWait?.();
            giveUpWait = null;
            controller.abort();
        },
    });
}
