/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The checks a menu's stored draft fails, for a page that publishes the draft without opening it: found by the
 * editor's own checks over what the editor's page would be given, and worded as the editor words them, so the two
 * pages can never say different things of one draft.
 */
import {
    at, createPageTranslator, filledText, record, text, type JsonClient, type Logger,
} from '@hryvinskyi/admin-ui';
import { pageChecks } from './adapters/checks.ts';
import { pageCatalogueListing } from './adapters/editor-catalogue.ts';
import { parseLoadedDraft } from './adapters/editor-client.ts';
import { parseEditorFacts, type EditorEndpointName } from './adapters/editor-document.ts';
import { pageRuleClient } from './adapters/rule-client.ts';
import { inspectDraft, type Checking } from './application/checks.ts';
import { mergedFindings } from './domain/checks/findings.ts';
import { checkContext } from './ui/check-context.ts';
import { checkSummary, type CheckRoutes } from './ui/check-words.ts';

/** What the checks reach of the page they run on. */
export interface ReviewPorts {
    readonly client: JsonClient;
    readonly locale: string;
    readonly signal: AbortSignal;
    readonly fonts: Checking['fonts'];
    readonly logger: Logger;
}

export interface FailedDraftCheck {
    readonly title: string;
    readonly description: string;
}

/** There is no part to open on a page that shows none. */
const NOWHERE: CheckRoutes = {
    open: () => undefined, design: () => undefined, show: () => undefined, view: () => undefined,
};

/** The sentences the review carries, by their keys. */
const worded = (value: unknown, path: string): ReadonlyMap<string, string> =>
    new Map(Object.entries(record(value, path)).map(([key, sentence]) => [key, text(sentence, at(path, key))]));

export async function checksOfStoredDraft(review: unknown, ports: ReviewPorts): Promise<FailedDraftCheck[]> {
    const { client, locale, signal, fonts, logger } = ports;
    const asked = record(review, '$');
    const page = record(asked['page'], at('$', 'page'));
    const urls = record(page['urls'], 'page.urls');
    const url = (name: EditorEndpointName): string => filledText(urls[name], at('page.urls', name));
    const token = filledText(asked['token'], at('$', 'token'));
    const draft = parseLoadedDraft(asked['draft'], at('$', 'draft'));
    const document = parseEditorFacts(page['data'], 'page.data');
    const facts = draft.linked ? { ...document, linked: draft.linked } : document;
    const [storeId] = facts.menu.storeIds;
    if (storeId === undefined) {
        return [];
    }
    const { parts } = draft.tree;
    const { design } = draft;
    const rules = pageRuleClient(client, url);
    const { vocabulary } = await rules.read(signal);
    const report = await inspectDraft(
        { ...facts, parts, vocabulary, seeing: rules, catalogue: pageCatalogueListing(client, url) },
        { ...pageChecks(client, url, facts.menu.id), fonts }, token, signal
    );
    if (report === 'expired') {
        throw new Error('The draft kept for the checks has expired.');
    }
    const findings = mergedFindings(report.findings, { ...facts, ...report, drawn: { storeId }, parts, design });
    const translator = createPageTranslator(locale, worded(page['phrases'], 'page.phrases'), logger);
    const context = checkContext({ facts, vocabulary, translator, locale, routes: NOWHERE }, { parts, design, rules: report.rules });

    return checkSummary(context, findings).rows
        .filter(({ tone }) => tone === 'error')
        .map(({ title, description }) => ({ title, description }));
}
