/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The editor's client over the page's JSON client and the addresses of its document: a GET of the `load` address
 * with the read deadline, for the draft or the version it names, which also answers how many changes that version
 * holds; a POST of the draft to the `save` address; and the writes of the open version.
 *
 * The tree travels as the engine prints it, as one text, so a field no form of this screen draws travels back exactly
 * as it arrived; the Design travels with every key it was read with, for the same reason, and the placement beside
 * them. The revision travels with all three, and the engine refuses the save when the draft has moved on. A publish
 * names the reviewed revision and optionally the time it should go live.
 *
 * The refusals of each are read as answers rather than failures — a tree, a Design or a placement the engine will
 * not read (422), a draft someone else has saved (409), a draft that does not differ from what is live (422) —
 * because the screen says something different for each, and a refusal this screen does not know stops the read
 * instead of being taken for one of them.
 */
import {
    at,
    ContractError,
    DEFAULT_DEADLINE_MS,
    filledText,
    bool,
    items,
    nullable,
    oneOf,
    READ_DEADLINE_MS,
    record,
    text,
    wholeNumber,
    type Fields,
    type JsonClient,
} from '@hryvinskyi/admin-ui';
import type {
    Campaigns, CancelPublish,
    ChangeCounting,
    ComparisonSide,
    DraftContent,
    DraftLoading,
    DraftSaving,
    LoadedDraft,
    MenuPublishing,
    PublishAnswer,
    PublishAsking,
    SaveAnswer,
} from '../application/ports.ts';
import type { DraftKeeping } from '../application/live-preview.ts';
import { knownThing, menuVersion, pendingTime, wordedMoment } from '../../shared/adapters/version.ts';
import { changeCount, printedTree, readChanges } from '../../shared/adapters/changes.ts';
import { askedPublish, parseHeaderTakeover } from '../../shared/adapters/publication.ts';
import { printTree } from '../domain/tree-document.ts';
import { readDesign, readPlacement } from './domain-places.ts';
import { readingMarks } from './reading-marks.ts';
import { countChanges, type EditorEndpointName } from './editor-document.ts';

/** The status a save of a tree, a Design or a placement the engine will not read is refused with. */
const REFUSED_CONTENT = 422;

/** The status a save against a revision the draft has moved on from is refused with. */
const STALE = 409;

/** What a save can be refused with, as the server names it. */
const REFUSALS = ['invalid_tree', 'invalid_design', 'invalid_placement', 'stale_draft'] as const;

/** What a publish can be refused with, as the server names it. */
const PUBLISH_REFUSALS = ['nothing_to_publish', 'time_not_ahead', 'stale_draft'] as const;

type RefusalCode = (typeof REFUSALS)[number];

type PublishRefusalCode = (typeof PUBLISH_REFUSALS)[number];

const refused: { readonly [C in RefusalCode]: (fields: Fields, path: string) => SaveAnswer } = {
    invalid_tree: (fields, path) => ({ kind: 'refusedTree', path: text(fields['path'], at(path, 'path')) }),
    invalid_design: (fields, path) => ({ kind: 'refusedDesign', path: text(fields['path'], at(path, 'path')) }),
    invalid_placement: (fields, path) => ({ kind: 'refusedPlacement', path: text(fields['path'], at(path, 'path')) }),
    stale_draft: () => ({ kind: 'stale' }),
};

const refusedPublish: { readonly [C in PublishRefusalCode]: () => PublishAnswer } = {
    stale_draft: () => ({ kind: 'stale' }),
    time_not_ahead: () => ({ kind: 'timeNotAhead' }),
    nothing_to_publish: () => ({ kind: 'nothingToPublish' }),
};

/** The query member that names the version a load reads. */
const VERSION_QUERY = 'version';

function comparisonSide(value: unknown, path: string, mark?: string): ComparisonSide {
    const fields = record(value, path);
    return {
        tree: printedTree(fields['tree'], at(path, 'tree'), mark),
        linked: fields['linked'] == null ? undefined : items(fields['linked'], at(path, 'linked'), knownThing),
    };
}

/** The draft a load answered; `mark` sets the parts a person adds to it apart from those of any other reading. */
export function parseLoadedDraft(value: unknown, path: string, mark?: string): LoadedDraft {
    const fields = record(value, path);
    const revision = wholeNumber(fields['revision'], at(path, 'revision'));
    const changes = readChanges(fields['changes'], at(path, 'changes'));
    return {
        version: menuVersion(fields['version'], at(path, 'version')),
        baseKey: filledText(fields['baseKey'], at(path, 'baseKey')),
        previewToken: fields['previewToken'] == null ? null : filledText(fields['previewToken'], at(path, 'previewToken')),
        changes,
        ...comparisonSide(fields, path, mark),
        comparisonBase: fields['comparisonBase'] == null ? null
            : comparisonSide(fields['comparisonBase'], at(path, 'comparisonBase')),
        design: readDesign(fields['design'], at(path, 'design')),
        placement: readPlacement(fields['placement'], at(path, 'placement')),
        revision,
        changed: changeCount(changes),
    };
}

/**
 * What a save answered: the revision the next save must name with the headers a publish would now take, or the
 * refusal it was refused with.
 */
export function parseSaveAnswer(value: unknown, path: string): SaveAnswer {
    const fields = record(value, path);
    if (fields['refused'] === undefined) {
        return {
            kind: 'saved',
            revision: wholeNumber(fields['revision'], at(path, 'revision')),
            headers: items(fields['headers'], at(path, 'headers'), parseHeaderTakeover),
        };
    }

    return refused[oneOf(REFUSALS, fields['refused'], at(path, 'refused'))](fields, path);
}

/** What a publish answered: the number the new live version got and since when it is live, or the refusal. */
export function parsePublishAnswer(value: unknown, path: string): PublishAnswer {
    const fields = record(value, path);
    if (fields['refused'] === undefined) {
        const pending = pendingTime(fields['pending'] ?? null, at(path, 'pending'));
        if (pending) return { kind: 'scheduled', liveFrom: pending };
        return {
            kind: 'published',
            version: wholeNumber(fields['version'], at(path, 'version')),
            liveFrom: wordedMoment(fields['liveFrom'], at(path, 'liveFrom')),
        };
    }

    return refusedPublish[oneOf(PUBLISH_REFUSALS, fields['refused'], at(path, 'refused'))]();
}

const printedDraft = (content: DraftContent) => ({
    tree: JSON.stringify(printTree(content.tree)),
    design: content.design,
    placement: { place: content.placement.place, storeIds: content.placement.storeIds },
});

type EditorClient = Campaigns & { cancelPublish: CancelPublish } & DraftKeeping & DraftLoading & ChangeCounting & DraftSaving
    & MenuPublishing & PublishAsking;

/**
 * The endpoints of the page's menu
 *
 * @param marks Gives each reading of a menu a mark of its own, which no other reading anywhere has
 */
export function pageEditorClient(
    client: JsonClient,
    url: (name: EditorEndpointName) => string,
    marks: () => string = readingMarks(crypto)
): EditorClient {
    const load = (version: number | undefined, signal: AbortSignal): Promise<unknown> => {
        const address = url('load');
        const asked = new URL(address);
        if (version !== undefined) asked.searchParams.set(VERSION_QUERY, String(version));
        return client.get(asked.href, { signal, timeoutMs: READ_DEADLINE_MS });
    };
    const write = async (endpoint: EditorEndpointName, body: object, signal: AbortSignal) =>
        record(await client.post(url(endpoint), body, {
            signal, answered: [400, STALE, REFUSED_CONTENT], timeoutMs: DEFAULT_DEADLINE_MS,
        }), '$');
    const campaign = (answer: Fields, expected?: number) => {
        const version = menuVersion(answer['version'], at('$', 'version'));
        if (version.kind !== 'campaign' || (expected !== undefined && version.id !== expected)) {
            throw new ContractError('version', 'the saved campaign');
        }
        return version;
    };
    const editor: EditorClient = {
        async comparison(version, signal) {
            return editor.read(signal, version);
        },
        async saveCampaign({ tree, ...input }, signal) {
            const answer = await write('saveCampaign', { ...input, tree: JSON.stringify(printTree(tree)) }, signal);
            if (answer['refused'] === 'name_too_long') return { kind: 'tooLong' };
            if (answer['refused'] === 'stale_draft') return { kind: 'stale' };
            if (answer['refused'] === 'invalid_tree') return { kind: 'refusedTree', path: text(answer['path'], 'path') };
            return { kind: 'saved', version: campaign(answer, input.version) };
        },
        async scheduleCampaign(input, signal) {
            const answer = await write('scheduleCampaign', input, signal);
            if (answer['refused'] === 'stale_draft') return { kind: 'stale' };
            if (answer['error'] !== undefined || answer['refused'] !== undefined) return { kind: 'invalidTime' };
            return { kind: 'scheduled', version: campaign(answer, input.version) };
        },
        async cancelPublish(signal) {
            const answer = await write('publishCancel', {}, signal);
            if (answer['pending'] !== null) throw new ContractError('pending', 'no waiting publication');
        },
        async read(signal: AbortSignal, version?: number): Promise<LoadedDraft> {
            return parseLoadedDraft(await load(version, signal), '$', marks());
        },
        async count(version: number, signal: AbortSignal): Promise<number> {
            return countChanges(record(await load(version, signal), '$')['changes'], at('$', 'changes'));
        },
        async keep(content, replacing, signal) {
            const body = { ...printedDraft(content), ...(replacing === null ? {} : { replacing }) };
            const fields = record(await client.post(url('previewDraft'), body, {
                signal, answered: [REFUSED_CONTENT], timeoutMs: DEFAULT_DEADLINE_MS,
            }), '$');
            if (fields['refused'] !== undefined) {
                oneOf(['invalid_tree', 'invalid_design'], fields['refused'], 'refused');
                return { path: text(fields['path'], 'path') };
            }
            return { token: filledText(fields['token'], 'token') };
        },
        async save(content: DraftContent, revision: number, signal: AbortSignal): Promise<SaveAnswer> {
            const body = { ...printedDraft(content), revision };
            const answer = await client.post(url('save'), body, {
                signal,
                answered: [REFUSED_CONTENT, STALE],
                timeoutMs: DEFAULT_DEADLINE_MS,
            });

            return parseSaveAnswer(answer, '$');
        },
        async askPublish(signal) {
            const answer = await write('askPublish', {}, signal);
            if (answer['refused'] !== undefined) {
                oneOf(['nothing_to_publish'], answer['refused'], 'refused');
                return { kind: 'nothingToPublish' };
            }
            return {
                kind: bool(answer['already'], 'already') ? 'already' : 'left',
                asked: nullable(answer['asked'], 'asked', askedPublish),
            };
        },
        async takeBack(signal) {
            return nullable((await write('askPublishCancel', {}, signal))['asked'], 'asked', askedPublish);
        },
        async publish(signal: AbortSignal, { revision, note, at: when }): Promise<PublishAnswer> {
            const answer = await write('publish', { revision, note, ...(when && { at: when }) }, signal);
            if (answer['error'] === 'at') return { kind: 'timeNotAhead' };
            const result = parsePublishAnswer(answer, '$');
            if (when && result.kind === 'published') throw new ContractError('pending', 'a waiting publication');
            return result;
        },
    };

    return Object.freeze(editor);
}
