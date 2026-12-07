/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A JSON client a test scripts: each request is recorded and waits until the test answers it with the JSON the server
 * would answer, or refuses it.
 */
import type { JsonClient, JsonRequestOptions } from '@hryvinskyi/admin-ui';

export interface Request {
    readonly method: 'get' | 'post';
    readonly url: string;
    readonly body: unknown;
    readonly timeoutMs: number | undefined;
}

export interface ScriptedClient {
    readonly client: JsonClient;
    /** Every request made, in order, without its abort signal. */
    readonly requests: Request[];
    /** Answers the oldest request still waiting with the JSON the server would answer. */
    answer(value: unknown): void;
    /** Fails the oldest request still waiting. */
    refuse(error: unknown): void;
}

interface Waiter {
    resolve(value: unknown): void;
    reject(error: unknown): void;
}

/** A JSON client whose every request waits for the test. */
export function scriptedClient(): ScriptedClient {
    const requests: Request[] = [];
    const waiting: Waiter[] = [];
    const wait = (method: Request['method'], url: string, body: unknown, options: JsonRequestOptions): Promise<unknown> => {
        requests.push({ method, url, body, timeoutMs: options.timeoutMs });
        return new Promise((resolve, reject) => void waiting.push({ resolve, reject }));
    };
    const take = (): Waiter => {
        const waiter = waiting.shift();
        if (waiter === undefined) {
            throw new Error('No request is waiting');
        }
        return waiter;
    };
    return {
        client: {
            get: (url, options) => wait('get', url, undefined, options),
            post: (url, body, options) => wait('post', url, body, options),
        },
        requests,
        answer: (value) => take().resolve(value),
        refuse: (error) => take().reject(error),
    };
}
