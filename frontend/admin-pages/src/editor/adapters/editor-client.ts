/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's client over the page's JSON client and the addresses of its document: a GET of the `load` address
 * with the read deadline, and a POST of the tree to the `save` address.
 *
 * The tree travels as the engine prints it, as one text, so a field no form of this screen draws travels back exactly
 * as it arrived; the revision travels beside it, and the engine refuses the save when the draft has moved on.
 *
 * Both refusals of a save are read as answers rather than failures — a tree the engine will not read (422) and a
 * draft someone else has saved (409) — because the screen says something different for each, and a refusal this
 * screen does not know stops the read instead of being taken for one of them.
 */
import {
    at,
    ContractError,
    DEFAULT_DEADLINE_MS,
    filledText,
    oneOf,
    READ_DEADLINE_MS,
    record,
    text,
    wholeNumber,
    type Fields,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type { DraftLoading, DraftSaving, LoadedDraft, SaveAnswer } from '../application/ports.ts';
import { parseTree, printTree } from '../domain/tree-document.ts';
import type { Tree } from '../domain/tree.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** The status a save of a tree the engine will not read is refused with. */
const REFUSED_TREE = 422;

/** The status a save against a revision the draft has moved on from is refused with. */
const STALE = 409;

/** What a save can be refused with, as the server names it. */
const REFUSALS = ['invalid_tree', 'stale_draft'] as const;

type RefusalCode = (typeof REFUSALS)[number];

const refused: { readonly [C in RefusalCode]: (fields: Fields, path: string) => SaveAnswer } = {
    invalid_tree: (fields, path) => ({ kind: 'refusedTree', path: text(fields['path'], at(path, 'path')) }),
    stale_draft: () => ({ kind: 'stale' }),
};

/** The draft a load answered: the tree it printed, read as the tree the editor works with. */
export function parseLoadedDraft(value: unknown, path: string): LoadedDraft {
    const fields = record(value, path);
    const printed = filledText(fields['tree'], at(path, 'tree'));
    const revision = wholeNumber(fields['revision'], at(path, 'revision'));
    let document: unknown;
    try {
        document = JSON.parse(printed);
    } catch {
        throw new ContractError(at(path, 'tree'), 'a printed tree');
    }
    const read = parseTree(document);
    if (!read.ok) {
        throw new ContractError(`${at(path, 'tree')}.${read.fault.path}`, `a tree (${read.fault.code})`);
    }

    return { tree: read.tree, revision };
}

/** What a save answered: the revision the next save must name, or the refusal it was refused with. */
export function parseSaveAnswer(value: unknown, path: string): SaveAnswer {
    const fields = record(value, path);
    if (fields['refused'] === undefined) {
        return { kind: 'saved', revision: wholeNumber(fields['revision'], at(path, 'revision')) };
    }

    return refused[oneOf(REFUSALS, fields['refused'], at(path, 'refused'))](fields, path);
}

export function pageEditorClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): DraftLoading & DraftSaving {
    const editor: DraftLoading & DraftSaving = {
        async read(signal: AbortSignal): Promise<LoadedDraft> {
            return parseLoadedDraft(await client.get(url('load'), { signal, timeoutMs: READ_DEADLINE_MS }), '$');
        },
        async save(tree: Tree, revision: number, signal: AbortSignal): Promise<SaveAnswer> {
            const body = { tree: JSON.stringify(printTree(tree)), revision };
            const answer = await client.post(url('save'), body, {
                signal,
                answered: [REFUSED_TREE, STALE],
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseSaveAnswer(answer, '$');
        },
    };

    return Object.freeze(editor);
}
