/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * A part's display rule, edited in the drawer with the expression builder: Apply writes the builder's rule into the
 * part as data, Remove takes it out, Cancel leaves the part as it was, and a builder that does not load says so and
 * changes nothing. The inspector reads the rule a part holds as a sentence, and offers the drawer.
 *
 * The builder is a fake behind the port the island loads it through, so a test edits the rule the way the builder
 * reports an edit: with the text of the new rule.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/preact';
import type { Logger } from '@hryvinskyi/admin-ui';
import { editorDescriptions, storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { drawInPage, testPage } from '../../test/editor-harness.tsx';
import { fakeTime } from '../../test/fake-time.ts';
import { condition, group, vocabularyAnswer } from '../../test/rule-fixtures.ts';
import { parseRuleSetup } from '../adapters/rule-client.ts';
import type { RuleBuilder, RuleBuilders } from '../application/display-rules.ts';
import type { TreeEdit } from '../application/tree-edits.ts';
import type { RuleSeeing } from '../application/view-as.ts';
import type { StoredObject } from '../domain/stored-values.ts';
import { locate, type Part } from '../domain/tree.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import { CatalogueStandingContext } from './catalogue-standing.ts';
import { FormRegion } from './FormRegion.tsx';
import { RuleDrawer } from './RuleDrawer.tsx';
import { DisplayRulesContext, type DisplayRules } from './use-display-rules.ts';

afterEach(cleanup);

const descriptions = editorDescriptions();
const setup = parseRuleSetup(vocabularyAnswer(), '$');
const t = testPage().translator.t;
const logger: Logger = { error: (): void => undefined };

const TRADE = group('all', condition('customer_group', '()', '2,3'));

const partWith = (cond: StoredObject | null): Part => {
    const stored = { id: 'i_trade', k: 'item', t: { '*': 'Trade portal' }, link: { k: 'none' }, sub: 'none' };
    const tree = treeOf(storedTree([cond === null ? stored : { ...stored, cond }]));
    const found = locate(tree.parts, 'i_trade');
    assert.ok(found !== null);

    return found.part;
};

interface FakeBuilder {
    readonly builders: RuleBuilders;
    /** What the builder was mounted with. */
    readonly mounted: { readonly value: string; readonly label: string }[];
    /** Reports an edit, as the builder does: the text of the rule it now holds. */
    edit(value: string): void;
}

function fakeBuilder(): FakeBuilder {
    const mounted: { value: string; label: string }[] = [];
    let changed: (value: string) => void = () => undefined;
    const builder: RuleBuilder = {
        mount: (_host, options, onChange, onDrawn) => {
            mounted.push({ value: options.value, label: options.label });
            changed = onChange;
            onDrawn();

            return { setValue: (): void => undefined, destroy: (): void => undefined };
        },
    };

    return {
        builders: { load: (): Promise<RuleBuilder> => Promise.resolve(builder) },
        mounted,
        edit: (value: string): void => changed(value),
    };
}

/** A "who sees it" that is asked and never answers: the drawer's own rules are what these tests are about. */
const silent: RuleSeeing = { whoSees: (): Promise<WhoSeesAnswer> => new Promise<WhoSeesAnswer>(() => undefined) };

interface Drawn {
    readonly edits: TreeEdit[];
    closed(): number;
}

function drawDrawer(part: Part, builders: RuleBuilders): Drawn {
    const edits: TreeEdit[] = [];
    let closed = 0;
    const parent: Part = {
        id: 'offers', kind: 'item', values: { link: { k: 'cms', id: 'offers' }, sub: 'drop' },
        children: [part], listsChildren: true,
    };
    const catalogue = { categories: [], pages: [{ identifier: 'offers', title: 'Offers', active: true }] };
    const drawer = (
        <RuleDrawer
            part={part}
            field="cond"
            descriptions={descriptions}
            parts={[parent]}
            version={{ kind: 'campaign', name: 'Black Friday' }}
            standing={{ kind: 'read', setup }}
            builders={builders}
            seeing={{ seeing: silent, pages: [], startPage: 'home', storeId: 1, today: '2026-12-10', timers: fakeTime().timers }}
            onEdit={(edit): void => void edits.push(edit)}
            onClose={(): void => void (closed += 1)}
            logger={logger}
        />
    );
    drawInPage(
        <CatalogueStandingContext.Provider value={{ kind: 'listed', catalogue }}>
            {drawer}
        </CatalogueStandingContext.Provider>
    );

    return { edits, closed: (): number => closed };
}

const apply = (): HTMLElement => screen.getByRole('button', { name: t('editor.rule.apply') });

describe('the rule drawer', () => {
    it('pairs the path with the campaign’s name for a campaign rule', async () => {
        const builder = fakeBuilder();
        drawDrawer(partWith(TRADE), builder.builders);
        await waitFor(() => assert.equal(builder.mounted.length, 1));

        assert.ok(screen.queryByText(`${t('editor.form.bar')} › Offers · Black Friday`),
            'the subtitle pairs the current catalogue title and open campaign');
    });

    it('writes the rule the builder holds into the part, as data, when Apply is pressed', async () => {
        const builder = fakeBuilder();
        const drawn = drawDrawer(partWith(null), builder.builders);
        await waitFor(() => assert.equal(builder.mounted.length, 1));

        assert.deepEqual(builder.mounted, [{ value: '', label: t('editor.rule.showOnlyWhen') }]);
        assert.equal(screen.queryByRole('button', { name: t('editor.rule.remove') }), null, 'no rule to remove yet');
        builder.edit(JSON.stringify(TRADE));
        fireEvent.click(apply());

        assert.deepEqual(drawn.edits, [{ kind: 'setField', change: { partId: 'i_trade', field: 'cond', value: TRADE } }]);
        assert.equal(drawn.closed(), 1);
    });

    it('opens the builder on the rule the part holds, and takes the rule out when nothing in it counts any more', async () => {
        const builder = fakeBuilder();
        const drawn = drawDrawer(partWith(TRADE), builder.builders);
        await waitFor(() => assert.equal(builder.mounted.length, 1));

        assert.deepEqual(JSON.parse(builder.mounted[0]?.value ?? ''), TRADE);
        builder.edit(JSON.stringify(group('all', condition('customer_group', '()', ''))));
        fireEvent.click(apply());

        assert.deepEqual(drawn.edits, [{ kind: 'clearField', partId: 'i_trade', field: 'cond' }]);
    });

    it('takes the rule out of the part with Remove the rule', async () => {
        const builder = fakeBuilder();
        const drawn = drawDrawer(partWith(TRADE), builder.builders);
        await waitFor(() => assert.equal(builder.mounted.length, 1));

        fireEvent.click(screen.getByRole('button', { name: t('editor.rule.remove') }));

        assert.deepEqual(drawn.edits, [{ kind: 'clearField', partId: 'i_trade', field: 'cond' }]);
        assert.equal(drawn.closed(), 1);
    });

    it('leaves the part as it was with Cancel, whatever the builder holds', async () => {
        const builder = fakeBuilder();
        const drawn = drawDrawer(partWith(TRADE), builder.builders);
        await waitFor(() => assert.equal(builder.mounted.length, 1));

        builder.edit(JSON.stringify(group('any', condition('customer_group', '==', '0'))));
        fireEvent.click(screen.getByRole('button', { name: t('editor.rule.cancel') }));

        assert.deepEqual(drawn.edits, []);
        assert.equal(drawn.closed(), 1);
    });

    it('says the builder could not be loaded, offers no Apply, and changes nothing', async () => {
        const drawn = drawDrawer(partWith(TRADE), { load: (): Promise<RuleBuilder> => Promise.reject(new Error('404')) });

        await waitFor(() => assert.ok(screen.getByText(t('editor.rule.builder.failed'))));
        assert.equal(apply().hasAttribute('disabled'), true);
        fireEvent.click(apply());
        assert.deepEqual(drawn.edits, []);
    });
});

describe('the rule in the inspector', () => {
    it('reads the rule the part holds as a sentence in the vocabulary’s words, and opens the drawer on it', () => {
        const opened: string[] = [];
        const rules: DisplayRules = {
            standing: { kind: 'read', setup },
            vocabulary: setup.vocabulary,
            today: '2026-11-18',
            open: (field: string): void => void opened.push(field),
            editing: null,
            close: (): void => undefined,
            prepare: (): void => undefined,
            ports: null,
        };
        const part = partWith(TRADE);
        drawInPage(
            <DisplayRulesContext.Provider value={rules}>
                <FormRegion part={part} descriptions={descriptions} onBack={(): void => undefined} onField={(): void => undefined} />
            </DisplayRulesContext.Provider>,
        );

        assert.ok(screen.getByText(t('editor.rule.onlyWhen', 'Customer group is one of Wholesale, Retailer')));
        fireEvent.click(screen.getByRole('button', { name: t('editor.rule.change') }));
        assert.deepEqual(opened, ['cond']);
    });
});
