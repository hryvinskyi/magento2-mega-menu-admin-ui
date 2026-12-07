/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * One write of the page at a time. A write asked for while another is on its way is not started: a second press of
 * a button, or a press elsewhere, sends nothing. Each write gets the gate's signal, which is aborted when the page
 * goes away; its outcome is the kit's (done, failed with the kit's failure, or replaced when it was aborted). A fault
 * is reported with its details; an answered refusal is an outcome, and is not.
 */
import { failureOf, isAnsweredRefusal, type Outcome } from '@hryvinskyi/admin-ui';

export interface WriteGate {
    /** Starts `work`, or answers null when a write is already on its way. */
    run<T>(work: (signal: AbortSignal) => Promise<T>): Promise<Outcome<T>> | null;
    /** Aborts the write on its way, if any: the page is going away. */
    cancel(): void;
}

export function createWriteGate(report: (error: unknown) => void): WriteGate {
    let running = false;
    const controller = new AbortController();

    async function settled<T>(work: (signal: AbortSignal) => Promise<T>): Promise<Outcome<T>> {
        try {
            return { kind: 'done', value: await work(controller.signal) };
        } catch (error) {
            if (controller.signal.aborted) {
                return { kind: 'replaced' };
            }
            if (!isAnsweredRefusal(error)) {
                report(error);
            }
            return { kind: 'failed', failure: failureOf(error) };
        } finally {
            running = false;
        }
    }

    return Object.freeze({
        run<T>(work: (signal: AbortSignal) => Promise<T>): Promise<Outcome<T>> | null {
            if (running) {
                return null;
            }
            running = true;
            return settled(work);
        },
        cancel(): void {
            controller.abort();
        },
    });
}
