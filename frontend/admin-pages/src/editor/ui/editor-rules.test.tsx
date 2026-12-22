/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's display rule through the real screen: the tree marks a part with a rule, the form reads it as a sentence in
 * the vocabulary's words, its button opens the drawer, and Apply writes the builder's rule into the draft the save
 * carries. The cases of the sentence, the drawer and "who sees it" are their own tests'; what is proven here is that
 * the parts are joined.
 */
import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { describedField, describedItem, editorData, editorWording } from '../../test/editor-document-fixtures.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import { drawEditor, type DrawnEditor } from '../../test/editor-harness.tsx';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import { SAVE_AFTER_MS } from '../application/autosave.ts';
import type { RuleBuilder, RuleSetup } from '../application/display-rules.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import { locate } from '../domain/tree.ts';

afterEach(cleanup);

const TRADE = group('all', condition('customer_group', '()', '2,3'));

/** The item kind, with a display rule among its fields. */
function ruledItem(): Record<string, unknown> {
    const item = describedItem();
    const fields = item['fields'];
    assert.ok(Array.isArray(fields));

    return { ...item, fields: [...fields, describedField({ name: 'cond', label: 'Display', type: 'rule' })] };
}

function openEditor(data: Record<string, unknown> = {}): { editor: DrawnEditor; edited(value: string): void } {
    let editRule: (value: string) => void = () => undefined;
    const builder: RuleBuilder = {
        mount: (_host, _options, onChange, onDrawn) => {
            editRule = onChange;
            onDrawn();

            return { setValue: (): void => undefined, destroy: (): void => undefined };
        },
    };
    const editor = drawEditor(editorData({ partKinds: [ruledItem()], ...data }), {
        seeing: { whoSees: (): Promise<WhoSeesAnswer> => new Promise<WhoSeesAnswer>(() => undefined) },
        rules: {
            reading: { read: (): Promise<RuleSetup> => Promise.resolve(parseRuleSetup(vocabularyAnswer(), '$')) },
            builders: { load: (): Promise<RuleBuilder> => Promise.resolve(builder) },
        },
    });

    return { editor, edited: (value) => editRule(value) };
}

it('marks and reads the rule a part holds, and writes the rule the drawer applies into the draft that is saved', async () => {
    const { editor, edited } = openEditor();
    await editor.read(treeOf({
        v: 1,
        kids: [
            { id: 'i_bags', k: 'item', t: { '*': 'Bags' }, link: { k: 'none' }, sub: 'none' },
            { id: 'i_sale', k: 'item', t: { '*': 'Sale' }, link: { k: 'none' }, sub: 'none', cond: TRADE },
        ],
    }));

    const sentence = 'Customer group is one of Wholesale, Retailer';
    await waitFor(() => assert.ok(screen.getByRole('treeitem', { name: /Sale/ }).querySelector(`[title*="${sentence}"]`)));
    assert.equal(screen.getByRole('treeitem', { name: /Bags/ }).querySelector('[title^="editor.rule.markShown"]'), null);

    fireEvent.click(screen.getByRole('treeitem', { name: /Sale/ }));
    const shown = screen.getByRole('group', { name: 'Display' });
    assert.ok(within(shown).getByText(new RegExp(`^editor\\.rule\\.onlyWhen ${sentence}`)));
    fireEvent.click(within(shown).getByRole('button', { name: editorWording('editor.rule.change') }));
    await waitFor(() => assert.ok(screen.getByRole('button', { name: editorWording('editor.rule.apply') }).hasAttribute('disabled') === false));

    assert.ok(screen.queryByText(`${editorWording('editor.form.bar')} · ${editorWording('editor.version.regular')}`),
        'the rule of a bar item names the bar and the regular version');
    const wholesale = group('all', condition('customer_group', '==', '2'));
    edited(JSON.stringify(wholesale));
    fireEvent.click(screen.getByRole('button', { name: editorWording('editor.rule.apply') }));
    act(() => editor.time.advance(SAVE_AFTER_MS));

    const saved = editor.saves.at(-1);
    assert.ok(saved !== undefined, 'the autosave sent the draft');
    assert.deepEqual(locate(saved.tree.parts, 'i_sale')?.part.values['cond'], wholesale);
    assert.deepEqual(editor.errors, []);
    assert.deepEqual([...editor.missing], [], 'every phrase the rule asked for is one the page ships');
});

it('names the containing bar item in a child’s rule drawer', async () => {
    const { editor } = openEditor();
    await editor.read(treeOf({ v: 1, kids: [{
        id: 'offers', k: 'item', t: { '*': 'Offers' }, sub: 'drop', link: { k: 'none' },
        kids: [{ id: 'trade', k: 'item', t: { '*': 'Trade' }, link: { k: 'none' }, sub: 'none', cond: TRADE }],
    }] }));
    fireEvent.click(screen.getByRole('treeitem', { name: /Trade/ }));
    fireEvent.click(await screen.findByRole('button', { name: editorWording('editor.rule.change') }));

    assert.ok(screen.queryByText(`${editorWording('editor.form.bar')} › Offers · ${editorWording('editor.version.regular')}`),
        'the subtitle names the top item');
});

it('offers the selected store’s CMS pages for a nested rule even without a preview frame', async () => {
    const contact = { value: 'cms:contact', label: 'CMS page: Contact', visit: { pageType: 'cms', cmsPage: 'contact', categoryId: null } };
    const { editor } = openEditor({ pages: [{ storeId: 1, pages: [contact] }] });
    const rule = group('any', TRADE, group('all', condition('cms_page', '()', 'contact')));
    await editor.read(treeOf({ v: 1, kids: [
        { id: 'trade', k: 'item', t: { '*': 'Trade' }, link: { k: 'none' }, sub: 'none', cond: rule },
    ] }));
    fireEvent.click(screen.getByRole('treeitem', { name: /Trade/ }));
    fireEvent.click(await screen.findByRole('button', { name: editorWording('editor.rule.change') }));

    const picker = await screen.findByRole('combobox', { name: editorWording('editor.rule.who.page') });
    assert.ok(within(picker).queryByRole('option', { name: 'CMS page: Contact' }), 'the store’s CMS page is a rule preview choice');
});
