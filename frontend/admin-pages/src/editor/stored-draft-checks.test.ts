/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The checks a stored draft fails, as another page of the module asks for them: found over what the editor's page
 * would be given, and worded as the editor words them.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import { createPageClient, isContractError } from '@hryvinskyi/admin-ui';
import { editorData, editorPhrases, EDITOR_URLS, editorWording, loadAnswer } from '../test/editor-document-fixtures.ts';
import { vocabularyAnswer } from '../test/rule-fixtures.ts';
import { checksOfStoredDraft } from './stored-draft-checks.ts';

const finding = (code: string, tone: string, partId: string, facts: object) => ({ code, tone, partId, storeId: null, facts });
const answers = new Map<string, unknown>([
    [EDITOR_URLS.checks, { findings: [
        finding('picture_without_alt', 'error', 'i_bags', {}),
        finding('switched_off', 'warn', 'i_sale', { kind: 'cms', place: 'link' }),
    ] }],
    [EDITOR_URLS.barParts, { stores: [{ storeId: 1, groups: [{ group: 0, leftOut: [] }] }] }],
    [EDITOR_URLS.ruleVocabulary, vocabularyAnswer()],
]);
const review = {
    module: 'https://admin.test/editor.js',
    page: { urls: EDITOR_URLS, phrases: editorPhrases(), data: editorData() },
    draft: loadAnswer(),
    token: 'kept-draft',
};

function check(asked: unknown, status = 200) {
    const tokens: (string | null)[] = [];
    const client = createPageClient({
        formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/',
        async fetch(url) {
            const [address] = url.split('?');
            const body = status === 200 ? answers.get(address ?? '') : { refused: 'expired_draft' };
            if (address === EDITOR_URLS.checks) tokens.push(new URL(url).searchParams.get('draft'));
            return { status: address === EDITOR_URLS.ruleVocabulary ? 200 : status, redirected: false, text: async () => JSON.stringify(
                address === EDITOR_URLS.ruleVocabulary ? vocabularyAnswer() : body) };
        },
    });
    return { tokens, found: checksOfStoredDraft(asked, {
        client, locale: 'en_GB', signal: new AbortController().signal,
        fonts: async () => ({ missing: new Set(), measure: () => 50 }),
        logger: { error: message => assert.fail(message) },
    }) };
}

it('answers the failing checks of the draft under its token, and not what only deserves a look', async () => {
    const { tokens, found } = check(review);

    assert.deepEqual(await found, [{
        title: 'editor.checks.alt Bags %2 %3',
        description: editorWording('editor.checks.altNote'),
    }]);
    assert.deepEqual(tokens, ['kept-draft']);
});

it('rejects when the kept draft has expired, rather than saying that nothing fails', async () => {
    await assert.rejects(check(review, 410).found);
});

it('rejects a review that is not one, naming the place of the fault', async () => {
    await assert.rejects(check({ ...review, token: '' }).found, isContractError);
});
