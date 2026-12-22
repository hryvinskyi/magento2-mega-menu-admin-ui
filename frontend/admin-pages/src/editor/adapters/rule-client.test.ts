/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the island asks the server about display rules, and how it reads the answers. What a rule may say is read with
 * the read deadline, kept whole for the builder, and read for the words the island needs of it — each field's label,
 * its operators and its values, whether it is a date and whether it is about the page. Who sees a part with a rule is
 * asked with the rule, the store view and the page, through the page's own JSON client, and read as a table of
 * groups and stretches of days before the screen is given any of it.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPageClient, isContractError, READ_DEADLINE_MS, type Fetch, type HttpResponse } from '@hryvinskyi/admin-ui';
import { editorUrl, type EDITOR_URLS } from '../../test/editor-document-fixtures.ts';
import { vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { scriptedClient } from '../../test/scripted-client.ts';
import { pageRuleClient } from './rule-client.ts';

const url = (name: keyof typeof EDITOR_URLS): string => editorUrl(name);

it('reads the vocabulary with the read deadline, keeping the builder its configuration whole', async () => {
    const scripted = scriptedClient();
    const rules = pageRuleClient(scripted.client, url);

    const reading = rules.read(new AbortController().signal);
    scripted.answer(vocabularyAnswer());
    const setup = await reading;

    assert.deepEqual(scripted.requests, [{ method: 'get', url: url('ruleVocabulary'), body: undefined, timeoutMs: READ_DEADLINE_MS }]);
    assert.deepEqual(setup.builderConfig, vocabularyAnswer()['config']);
    assert.deepEqual(setup.vocabulary.fields.map((field) => [field.code, field.label, field.isDate, field.aboutPage]), [
        ['customer_group', 'Customer group', false, false],
        ['date', 'Date', true, false],
        ['page_type', 'Page type', false, true],
        ['cms_page', 'CMS page', false, true],
        ['weather', 'Weather', false, false],
    ]);
    assert.deepEqual(setup.vocabulary.fields[0]?.operators[2], { value: '()', label: 'is one of' });
    assert.deepEqual(setup.vocabulary.fields[0]?.options[1], { value: '2', label: 'Wholesale' });
});

describe('who sees a rule', () => {
    const table = {
        stretches: [{ from: '2026-12-10', to: '2026-12-21' }, { from: '2026-12-22', to: null }],
        rows: [{ groupId: 2, name: 'Wholesale', shown: [false, true] }],
    };

    /** The rule client over the page's own JSON client, and a server that answers every request with one body. */
    function server(body: unknown): { readonly rules: ReturnType<typeof pageRuleClient>; readonly calls: { url: string; body: string }[] } {
        const calls: { url: string; body: string }[] = [];
        const fetch: Fetch = (address, init): Promise<HttpResponse> => {
            calls.push({ url: address, body: typeof init.body === 'string' ? init.body : '' });

            return Promise.resolve({ status: 200, redirected: false, text: (): Promise<string> => Promise.resolve(JSON.stringify(body)) });
        };
        const page = createPageClient({ formKey: 'form-key-1', baseUrl: 'https://admin.test/admin/', fetch });

        return { rules: pageRuleClient(page, editorUrl), calls };
    }

    it('is asked with the rule, the store view and the page, and read as the table of groups and stretches', async () => {
        const { rules, calls } = server(table);

        const answer = await rules.whoSees({ k: 'all' }, 1, 'cart', new AbortController().signal);

        assert.deepEqual(answer, table);
        assert.ok(calls[0]?.url.startsWith(editorUrl('whoSees')), 'the menu’s own address, with the page’s form key added');
        assert.deepEqual(JSON.parse(calls[0]?.body ?? ''), { rule: { k: 'all' }, storeId: 1, page: 'cart' });
    });

    it('is refused when a row does not say for each stretch whether the group sees it', async () => {
        await assert.rejects(
            server({ ...table, rows: [{ groupId: 2, name: 'Wholesale', shown: 'yes' }] }).rules.whoSees({}, 1, 'home', new AbortController().signal),
            (error: unknown) => isContractError(error),
        );
    });
});
