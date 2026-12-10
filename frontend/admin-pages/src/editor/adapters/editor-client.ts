/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's client over the page's JSON client and the addresses of its document: a GET of the `load` address
 * with the read deadline, a POST of the tree to the `save` address, and an empty POST of the `publish` address.
 *
 * The tree travels as the engine prints it, as one text, so a field no form of this screen draws travels back exactly
 * as it arrived; the revision travels beside it, and the engine refuses the save when the draft has moved on. A
 * publish carries nothing at all: what goes live is the draft the shop has stored.
 *
 * The refusals of each are read as answers rather than failures — a tree the engine will not read (422), a draft
 * someone else has saved (409), a draft that does not differ from what is live (422) — because the screen says
 * something different for each, and a refusal this screen does not know stops the read instead of being taken for
 * one of them.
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
import type {
    DraftLoading,
    DraftSaving,
    LoadedDraft,
    MenuPublishing,
    PublishAnswer,
    SaveAnswer,
} from '../application/ports.ts';
import { parseTree, printTree } from '../domain/tree-document.ts';
import type { Tree } from '../domain/tree.ts';
import type { EditorEndpointName } from './editor-document.ts';

/** The status a save of a tree the engine will not read is refused with. */
const REFUSED_TREE = 422;

/** The status a save against a revision the draft has moved on from is refused with. */
const STALE = 409;

/** The status a publish of a draft that does not differ from what is live is refused with. */
const NOTHING_TO_PUBLISH = 422;

/** What a save can be refused with, as the server names it. */
const REFUSALS = ['invalid_tree', 'stale_draft'] as const;

/** What a publish can be refused with, as the server names it. */
const PUBLISH_REFUSALS = ['nothing_to_publish'] as const;

type RefusalCode = (typeof REFUSALS)[number];

type PublishRefusalCode = (typeof PUBLISH_REFUSALS)[number];

const refused: { readonly [C in RefusalCode]: (fields: Fields, path: string) => SaveAnswer } = {
    invalid_tree: (fields, path) => ({ kind: 'refusedTree', path: text(fields['path'], at(path, 'path')) }),
    stale_draft: () => ({ kind: 'stale' }),
};

const refusedPublish: { readonly [C in PublishRefusalCode]: () => PublishAnswer } = {
    nothing_to_publish: () => ({ kind: 'nothingToPublish' }),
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

/** What a publish answered: the number the new live version got, or the refusal it was refused with. */
export function parsePublishAnswer(value: unknown, path: string): PublishAnswer {
    const fields = record(value, path);
    if (fields['refused'] === undefined) {
        return { kind: 'published', version: wholeNumber(fields['version'], at(path, 'version')) };
    }

    return refusedPublish[oneOf(PUBLISH_REFUSALS, fields['refused'], at(path, 'refused'))]();
}

export function pageEditorClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string
): DraftLoading & DraftSaving & MenuPublishing {
    const editor: DraftLoading & DraftSaving & MenuPublishing = {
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
        async publish(signal: AbortSignal): Promise<PublishAnswer> {
            const answer = await client.post(url('publish'), {}, {
                signal,
                answered: [NOTHING_TO_PUBLISH],
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parsePublishAnswer(answer, '$');
        },
    };

    return Object.freeze(editor);
}
