/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * "Who sees it" in the rule drawer: the server is asked about the rule as it stands in the builder, once the rule
 * has stopped changing, on the page chosen above the table, and the table shows its answer — never an answer for a
 * rule or a page the admin has moved on from.
 */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import { fakeTime, type FakeTime } from '../../test/fake-time.ts';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import type { PreviewPage } from '../adapters/editor-document.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import type { StoredObject, StoredValue } from '../domain/stored-values.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import { WhoSeesIt } from './WhoSeesIt.tsx';

afterEach(cleanup);

const vocabulary = parseRuleSetup(vocabularyAnswer(), '$').vocabulary;
const t = testPage().translator.t;
const logger: Logger = { error: (): void => undefined };

const page = (value: string, label: string): PreviewPage =>
    ({ value, label, visit: { pageType: value, categoryId: null, cmsPage: null } });

const PAGES = [page('home', 'Home page'), page('cms:contact', 'CMS page: Contact')];

interface Asked {
    readonly rule: StoredValue;
    readonly page: string;
    answer(table: WhoSeesAnswer): Promise<void>;
}

/** A "who sees it" whose every question waits until the test answers it, in whatever order the test likes. */
function askedServer(): { readonly seeing: RuleSeeing; readonly asked: Asked[] } {
    const asked: Asked[] = [];
    const seeing: RuleSeeing = {
        whoSees: (rule, _storeId, chosen): Promise<WhoSeesAnswer> => new Promise<WhoSeesAnswer>((resolve) => {
            asked.push({
                rule,
                page: chosen,
                answer: async (table: WhoSeesAnswer): Promise<void> => {
                    await act(async () => {
                        resolve(table);
                        await Promise.resolve();
                    });
                },
            });
        }),
    };

    return { seeing, asked };
}

const oneDay = (rows: readonly (readonly [number, string, boolean])[]): WhoSeesAnswer => ({
    stretches: [{ from: '2026-12-10', to: null }],
    rows: rows.map(([groupId, name, shown]) => ({ groupId, name, shown: [shown] })),
});

const cells = (): readonly (string | null)[] =>
    screen.getAllByRole('cell').map((cell) => cell.getAttribute('aria-label'));

const anyDay = t('editor.rule.who.anyDay');

/** Draws "who sees it" on `rule`; the answer hands it the next rule, as the builder does after an edit. */
function draw(rule: StoredObject, seeing: RuleSeeing, time: FakeTime): (next: StoredObject) => void {
    let change: (next: StoredObject) => void = () => undefined;
    function Drawer(): JSX.Element {
        const [current, setCurrent] = useState(rule);
        change = setCurrent;

        return (
            <WhoSeesIt
                rule={current}
                vocabulary={vocabulary}
                seeing={seeing}
                pages={PAGES}
                startPage="home"
                storeId={1}
                today="2026-12-10"
                timers={time.timers}
                logger={logger}
            />
        );
    }
    drawInPage(<Drawer />);

    return (next: StoredObject): void => {
        act(() => change(next));
    };
}

it('asks about the rule on the page chosen above the table, and shows the server’s answer for it', async () => {
    const server = askedServer();
    const time = fakeTime();
    const rule = group('all', condition('cms_page', '()', 'contact'));
    draw(rule, server.seeing, time);

    act(() => time.advance(1000));
    fireEvent.change(screen.getByRole('combobox', { name: t('editor.rule.who.page') }), { target: { value: 'cms:contact' } });
    act(() => time.advance(1000));
    await server.asked[1]?.answer(oneDay([[0, 'NOT LOGGED IN', true], [2, 'Wholesale', false]]));

    assert.deepEqual(server.asked.map((question) => [question.page, question.rule]), [['home', rule], ['cms:contact', rule]]);
    assert.ok(screen.getByRole('rowheader', { name: t('editor.rule.who.guests', 'NOT LOGGED IN') }));
    assert.deepEqual(cells(), [
        t('editor.rule.who.shownCell', t('editor.rule.who.guests', 'NOT LOGGED IN'), anyDay),
        t('editor.rule.who.hiddenCell', 'Wholesale', anyDay),
    ]);
});

it('keeps the answer for the newest rule when an answer for an older one arrives after it', async () => {
    const server = askedServer();
    const time = fakeTime();
    const change = draw(group('all', condition('customer_group', '==', '2')), server.seeing, time);

    act(() => time.advance(1000));
    change(group('all', condition('customer_group', '==', '3')));
    act(() => time.advance(1000));
    await server.asked[1]?.answer(oneDay([[2, 'Wholesale', false], [3, 'Retailer', true]]));
    await server.asked[0]?.answer(oneDay([[2, 'Wholesale', true], [3, 'Retailer', false]]));

    assert.equal(server.asked.length, 2);
    assert.deepEqual(cells(), [
        t('editor.rule.who.hiddenCell', 'Wholesale', anyDay),
        t('editor.rule.who.shownCell', 'Retailer', anyDay),
    ]);
});

it('asks once the rule has stopped changing, about the rule as it then stands', () => {
    const server = askedServer();
    const time = fakeTime();
    const change = draw(group('all', condition('customer_group', '==', '2')), server.seeing, time);

    act(() => time.advance(100));
    change(group('all', condition('customer_group', '()', '2,3')));
    act(() => time.advance(100));
    const last = group('all', condition('customer_group', '()', '2,3,0'));
    change(last);
    act(() => time.advance(1000));

    assert.deepEqual(server.asked.map((question) => question.rule), [last]);
});
