/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What the inspector says about a part the preview left out: that its rule is not met for the visit looked at, in the
 * words of the day it is looked at, and a way to look as a group the rule is met for, when the server can say which.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { act, cleanup, fireEvent, screen } from '@testing-library/preact';
import { drawInPage } from '../../test/editor-harness.tsx';
import type { RuleSeeing } from '../application/view-as.ts';
import type { Part } from '../domain/tree.ts';
import { startingView, type ViewAs } from '../domain/view-as.ts';
import type { WhoSeesAnswer } from '../domain/view-as-offer.ts';
import { HiddenNotice } from './HiddenNotice.tsx';

afterEach(cleanup);

const TODAY = '2026-12-10';
const GROUPS = [{ id: 0, code: 'NOT LOGGED IN' }, { id: 1, code: 'General' }, { id: 2, code: 'Wholesale' }];

const RULE = { k: 'any', kids: [{ k: 'group', in: [2] }] };

const part = (values: Part['values']): Part => ({ id: 'i_trade', kind: 'item', values, children: [], listsChildren: false });

const TABLE: WhoSeesAnswer = {
    stretches: [{ from: '2026-12-10', to: '2026-12-21' }, { from: '2026-12-22', to: null }],
    rows: [
        { groupId: 0, name: 'NOT LOGGED IN', shown: [false, false] },
        { groupId: 2, name: 'Wholesale', shown: [true, true] },
    ],
};

interface Drawn {
    /** What the notice's button asked the screen to look as: the group, and the day or nothing for today. */
    readonly lookedAs: (readonly [number, string | null])[];
    /** What the server was asked who sees. */
    readonly asked: { readonly rule: unknown; readonly storeId: number; readonly page: string }[];
}

async function draw(options: {
    readonly part?: Part;
    readonly hidden?: boolean;
    readonly view?: ViewAs;
    readonly answer?: Promise<WhoSeesAnswer>;
    readonly seeing?: RuleSeeing | null;
} = {}): Promise<Drawn> {
    const drawn: Drawn = { lookedAs: [], asked: [] };
    const seeing: RuleSeeing | null = options.seeing === undefined
        ? {
            whoSees: (rule, storeId, page): Promise<WhoSeesAnswer> => {
                drawn.asked.push({ rule, storeId, page });

                return options.answer ?? Promise.resolve(TABLE);
            },
        }
        : options.seeing;
    drawInPage(
        <HiddenNotice
            part={options.part ?? part({ cond: RULE })}
            hidden={options.hidden ?? true}
            view={options.view ?? startingView(0)}
            today={TODAY}
            groups={GROUPS}
            storeId={1}
            seeing={seeing}
            onViewAs={(groupId, day) => void drawn.lookedAs.push([groupId, day])}
            logger={{ error: () => undefined }}
        />
    );
    await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
    });

    return drawn;
}

describe('the notice of a part the preview left out', () => {
    it('says its rule is not met for the group looked at today', async () => {
        await draw();

        assert.ok(screen.getByText('editor.rule.hiddenToday NOT LOGGED IN %2 %3'));
    });

    it('says the day when the day looked at is not today', async () => {
        await draw({ view: { ...startingView(2), day: '2026-12-15' } });

        assert.ok(screen.getByText('editor.rule.hiddenOn Wholesale 15 Dec %3'));
    });

    it('is not there for a part the preview shows', async () => {
        const drawn = await draw({ hidden: false });

        assert.equal(screen.queryByText(/editor\.rule\.hidden/), null);
        assert.deepEqual(drawn.asked, [], 'nobody is asked about a part that is shown');
    });
});

describe('the way to look as a group the rule is met for', () => {
    it('asks who sees the part’s own rule on the page looked at, and looks as the first group that does', async () => {
        const view = { ...startingView(0), page: 'cart' };
        const drawn = await draw({ view });

        assert.deepEqual(drawn.asked, [{ rule: RULE, storeId: 1, page: 'cart' }]);
        fireEvent.click(screen.getByRole('button', { name: 'editor.rule.viewAs Wholesale %2 %3' }));

        assert.deepEqual(drawn.lookedAs, [[2, null]]);
    });

    it('names the first day of the stretch when the group sees the part only from a later one', async () => {
        const later: WhoSeesAnswer = { ...TABLE, rows: [{ groupId: 1, name: 'General', shown: [false, true] }] };
        const drawn = await draw({ answer: Promise.resolve(later) });

        fireEvent.click(screen.getByRole('button', { name: 'editor.rule.viewAsOn General 22 Dec %3' }));

        assert.deepEqual(drawn.lookedAs, [[1, '2026-12-22']]);
    });

    it('is not offered when the server has no answer, and the notice stays', async () => {
        await draw({ answer: Promise.reject(new Error('offline')) });

        assert.ok(screen.getByText('editor.rule.hiddenToday NOT LOGGED IN %2 %3'));
        assert.equal(screen.queryByRole('button'), null);
    });

    it('is not offered when the screen cannot ask', async () => {
        await draw({ seeing: null });

        assert.ok(screen.getByText('editor.rule.hiddenToday NOT LOGGED IN %2 %3'));
        assert.equal(screen.queryByRole('button'), null);
    });

    it('is not offered, and nothing is asked, for a part with no rule of its own', async () => {
        const drawn = await draw({ part: part({}) });

        assert.equal(screen.queryByRole('button'), null);
        assert.deepEqual(drawn.asked, []);
    });
});
