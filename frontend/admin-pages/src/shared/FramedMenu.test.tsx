/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { afterEach, it } from 'node:test';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { KitProvider } from '@hryvinskyi/admin-ui';
import {
    barItemPicked, drawn, figures, ready, type FromThePreview, type ToThePreview,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { testKit } from '../test/editor-harness.tsx';
import { FramedMenu } from './FramedMenu.tsx';

const SHOP = 'https://shop.test';
const words = { title: 'The menu', busy: 'Loading', failed: 'Not drawn', retry: 'Load again' };

afterEach(cleanup);

function draw() {
    const heard = { picked: [] as string[], reloads: 0 };
    const menu = (tell: ToThePreview | null) => <KitProvider kit={testKit()}>
        <FramedMenu src={SHOP + '/preview?draft=t'} width={1216} height={540} words={words} tell={tell}
            picked={key => heard.picked.push(key)} reload={() => { heard.reloads++; }} />
    </KitProvider>;
    const { rerender } = render(menu(figures('bags', [])));
    const told: unknown[] = [];
    const shop = { postMessage: (message: unknown, origin: string) => told.push([message, origin]) };
    Object.defineProperty(screen.getByTitle(words.title), 'contentWindow', { value: shop, configurable: true });
    const say = (message: FromThePreview, source: object = shop, origin = SHOP) => act(() => {
        const event = new MessageEvent('message', { origin, data: message });
        Object.defineProperty(event, 'source', { value: source });
        window.dispatchEvent(event);
    });
    return { heard, told, say, tell: (message: ToThePreview | null) => act(() => rerender(menu(message))) };
}

it('the frame is told what to show once it listens, and again whenever that changes', async () => {
    const { told, say, tell } = draw();
    await tell(figures('gear', []));
    assert.deepEqual(told, []);
    await say(ready());
    assert.equal(screen.queryAllByRole('status').length, 0);
    await tell(figures('sale', []));
    await tell(null);
    assert.deepEqual(told, [[figures('gear', []), SHOP], [figures('sale', []), SHOP]], 'nothing to show is not told');
});

it('a menu that is no longer kept is taken away, whatever the frame says next, and can be loaded again', async () => {
    const { heard, say } = draw();
    await say(ready());
    await say(drawn('t', 'expired'));
    await say(ready());
    assert.equal(screen.queryAllByTitle(words.title).length, 0);
    assert.match(screen.getByRole('alert').textContent ?? '', /Not drawn/);
    fireEvent.click(screen.getByRole('button', { name: words.retry }));
    assert.equal(heard.reloads, 1);
});

it('an item picked in the menu is heard from the frame alone', async () => {
    const { heard, say } = draw();
    await say(ready());
    await say(barItemPicked('other window'), {});
    await say(barItemPicked('other site'), undefined, 'https://else.test');
    await say(barItemPicked('bags'));
    assert.deepEqual(heard.picked, ['bags']);
});

it('the menu fills its element, also one that is wider than the screen it is drawn at', async t => {
    t.mock.getter(HTMLElement.prototype, 'clientWidth', () => 2432);
    draw();
    assert.equal(screen.getByTitle<HTMLElement>(words.title).style.transform, 'scale(2)');
});

it('a menu the shop has not drawn in twenty seconds is said not to be there', t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    draw();
    act(() => t.mock.timers.tick(19_999));
    assert.equal(screen.queryAllByRole('alert').length, 0);
    act(() => t.mock.timers.tick(1));
    assert.match(screen.getByRole('alert').textContent ?? '', /Not drawn/);
});
