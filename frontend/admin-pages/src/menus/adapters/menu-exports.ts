/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The exports the server writes, asked of the export address with the admin's request rules: a GET (`?id=<id>` for one
 * menu, `?all=1` for every one) marked `isAjax`, with a deadline and the caller's signal, whose answer is read as text
 * under the name the server gives it in `Content-Disposition`. The text must be a menu export — a JSON object whose
 * first member is `mega_menu_export` — and its menus are counted for the page's message.
 *
 * Failures are the kit's request failures: nothing came back (`network`, `timeout`); an answer that came through a
 * redirect, or a success that is not JSON (the admin's sign-in page), means the session ended (`expired`); a 400 is
 * refused with the reason the server gave (`rejected`); a 403 is `forbidden`; any other status, a JSON success that is
 * no export, and a file without a name, are the server's failure.
 */
import { isRecord, list, RequestError, type HttpResponse } from '@hryvinskyi/admin-ui';
import type { ExportedFile, MenuExports } from '../application/ports.ts';

/** What the download reads of a fetch response: the kit's part, and the headers. */
export interface DownloadResponse extends HttpResponse {
    readonly headers: { get(name: string): string | null };
}

export type DownloadFetch = (url: string, init: RequestInit) => Promise<DownloadResponse>;

export interface MenuExportsOptions {
    /** The export address. */
    readonly url: string;
    /** What a relative address resolves against (the page's own). */
    readonly baseUrl: string;
    readonly fetch: DownloadFetch;
    /** How long an export may take, in milliseconds; EXPORT_DEADLINE_MS when left out. */
    readonly timeoutMs?: number;
}

/** How long an export may take when the caller names none: the server writes the whole file first. */
export const EXPORT_DEADLINE_MS = 30_000;

const MARKER = 'mega_menu_export';
const FILE_NAME = /filename="([^"]+)"/;
const REJECTED = 400;
const FORBIDDEN = 403;

/** The reason a 400 answer gives as `error`; null when it gives none. */
function reasonOf(text: string): string | null {
    const body = jsonOf(text);
    const error = body.ok && isRecord(body.value) ? body.value['error'] : null;
    return typeof error === 'string' && error !== '' ? error : null;
}

function jsonOf(text: string): { readonly ok: true; readonly value: unknown } | { readonly ok: false } {
    try {
        const value: unknown = JSON.parse(text);
        return { ok: true, value };
    } catch {
        return { ok: false };
    }
}

/** The failure an answer stands for, or null for a success. */
function refusalOf(response: DownloadResponse, text: string): RequestError | null {
    if (response.redirected) {
        return new RequestError('expired');
    }
    if (response.status === REJECTED) {
        return new RequestError('rejected', reasonOf(text));
    }
    if (response.status === FORBIDDEN) {
        return new RequestError('forbidden');
    }
    return response.status < 200 || response.status > 299 ? new RequestError('server') : null;
}

/** How many menus an export holds; the server's failure for a JSON body that is no export. */
function menusIn(value: unknown): number {
    if (!isRecord(value) || Object.keys(value)[0] !== MARKER) {
        throw new RequestError('server');
    }
    return list(value['menus'], '$.menus').length;
}

export function httpMenuExports(options: MenuExportsOptions): MenuExports {
    async function download(query: Readonly<Record<string, string>>, signal: AbortSignal): Promise<ExportedFile> {
        const target = new URL(options.url, options.baseUrl);
        for (const [name, value] of Object.entries(query)) {
            target.searchParams.set(name, value);
        }
        target.searchParams.set('isAjax', 'true');
        const deadline = AbortSignal.timeout(options.timeoutMs ?? EXPORT_DEADLINE_MS);
        let response: DownloadResponse;
        let text: string;
        try {
            response = await options.fetch(target.href, {
                method: 'GET',
                credentials: 'same-origin',
                headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
                signal: AbortSignal.any([signal, deadline]),
            });
            text = await response.text();
        } catch (error) {
            if (signal.aborted) {
                throw error;
            }
            throw new RequestError(deadline.aborted ? 'timeout' : 'network', null, { cause: error });
        }
        const refused = refusalOf(response, text);
        if (refused !== null) {
            throw refused;
        }
        const body = jsonOf(text);
        if (!body.ok) {
            throw new RequestError('expired');
        }
        const count = menusIn(body.value);
        const fileName = FILE_NAME.exec(response.headers.get('Content-Disposition') ?? '')?.[1];
        if (fileName === undefined) {
            throw new RequestError('server');
        }
        return { fileName, text, count };
    }
    return Object.freeze({
        one: (id: number, signal: AbortSignal): Promise<ExportedFile> => download({ id: String(id) }, signal),
        all: (signal: AbortSignal): Promise<ExportedFile> => download({ all: '1' }, signal),
    });
}
