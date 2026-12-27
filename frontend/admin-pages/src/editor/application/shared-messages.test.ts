/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The messages every storefront preview has are the same ones the menu's preview speaks: on the menu's channel, each is
 * read by the menu's protocol as the menu writes it, and the menu's own is read by the shared protocol. An editor and a
 * render of two versions therefore go on understanding each other.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
    cancel, drawn, mode, outline, partClicked, partsHidden, PREVIEW_CHANNEL, readFromThePreview, readToThePreview, ready,
    show,
} from 'Hryvinskyi_MegaMenuApi/preview-protocol';
import { previewProtocol, type NoMessages } from 'Hryvinskyi_StorefrontPreview/preview-protocol';

const { frame, editor } = previewProtocol<NoMessages, NoMessages>(PREVIEW_CHANNEL, { fromTheFrame: {}, toTheFrame: {} });

const said: readonly (readonly [string, object, object])[] = [
    ['ready', frame.ready(), ready()],
    ['drawn', frame.drawn('0f', 'expired'), drawn('0f', 'expired')],
    ['partClicked', frame.partClicked('i_bags'), partClicked('i_bags')],
    ['partsHidden', frame.partsHidden(['i_trade', 'b_sale']), partsHidden(['i_trade', 'b_sale'])],
];
for (const [name, shared, menus] of said) {
    it(`the render says ${name} in the same words in the shared protocol and in the menu’s`, () => {
        assert.deepEqual(readFromThePreview(shared), menus);
        assert.deepEqual(editor.read(menus), shared);
    });
}

const told: readonly (readonly [string, object, object])[] = [
    ['show', editor.show('0f'), show('0f')],
    ['cancel', editor.cancel(), cancel()],
    ['mode', editor.mode('try'), mode('try')],
    ['outline', editor.outline('i_bags', 'Item'), outline('i_bags', 'Item')],
];
for (const [name, shared, menus] of told) {
    it(`the editor says ${name} in the same words in the shared protocol and in the menu’s`, () => {
        assert.deepEqual(readToThePreview(shared), menus);
        assert.deepEqual(frame.read(menus), shared);
    });
}
