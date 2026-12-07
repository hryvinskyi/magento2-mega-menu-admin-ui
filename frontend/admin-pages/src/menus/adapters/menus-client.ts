/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The Menus page's client over the page's JSON client and the addresses of its document: the menus the page was
 * printed with, read when asked for; a GET of the `content` address with the read deadline; and a POST of a JSON body
 * to the address of each action, with the client's own deadline, its refusal (422) read as an answer. A file to import
 * travels as text in the body, to be read and then imported, each with a longer deadline: the server reads the whole
 * file and looks up every thing it names. Every answer is read before anyone sees it, and nothing is sent twice.
 */
import { DEFAULT_DEADLINE_MS, READ_DEADLINE_MS, type JsonClient } from '@hryvinskyi/admin-ui';
import type { MenusPageClient } from '../application/ports.ts';
import type { MenusData } from '../domain/model.ts';
import { parseImported, parsePreview, wireChoices } from './import-answers.ts';
import { parseCreated, parseDeleted, parseRenamed } from './menu-answers.ts';
import type { MenusEndpointName } from './menus-document.ts';
import { parseMenusData } from './menus-data.ts';

/** The status the server refuses an action with, carrying the refusal's code. */
const REFUSED = 422;

/** How long reading or importing a file may take, in milliseconds. */
export const FILE_DEADLINE_MS = 30_000;

export function pageMenusClient(client: JsonClient, url: (name: MenusEndpointName) => string, printed: unknown): MenusPageClient {
    const post = (name: MenusEndpointName, body: unknown, signal: AbortSignal, timeoutMs = DEFAULT_DEADLINE_MS): Promise<unknown> =>
        client.post(url(name), body, { signal, answered: [REFUSED], timeoutMs });
    const menus: MenusPageClient = {
        printed: (): MenusData => parseMenusData(printed, '$'),
        async read(signal: AbortSignal): Promise<MenusData> {
            const answer = await client.get(url('content'), { signal, timeoutMs: READ_DEADLINE_MS });
            return parseMenusData(answer, '$');
        },
        create: async (menu, signal) => parseCreated(await post('create', menu, signal)),
        rename: async (id, name, signal) => parseRenamed(await post('rename', { id, name }, signal)),
        duplicate: async (id, signal) => parseCreated(await post('duplicate', { id }, signal)),
        remove: async (id, signal) => parseDeleted(await post('delete', { id }, signal)),
        previewImport: async (file, signal) => parsePreview(await post('importPreview', { file }, signal, FILE_DEADLINE_MS)),
        importMenus: async (file, choices, signal) =>
            parseImported(await post('importCommit', { file, choices: wireChoices(choices) }, signal, FILE_DEADLINE_MS)),
    };
    return Object.freeze(menus);
}
