/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Choosing a picture in the shop's media browser: what the browser writes back into the element it was given — a
 * media address, the directive the shop's pages understand, or the address of the page that decodes it — becomes the
 * path of the file below the media folder, and the browser is opened on the address the page's document gives, for
 * an element the adapter made, which it takes away again whatever the answer.
 */
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { fakeTime, type FakeTime } from '../../test/fake-time.ts';
import {
    amdMediaBrowser,
    mediaBrowserPictures,
    mediaPathOf,
    type MediaBrowser,
    type MediaBrowserOptions,
} from './media-picture.ts';

const ADDRESS = 'https://admin.test/admin/cms/wysiwyg_images/index/key/m1/';

/** What the shop's own `{{media url="…"}}` directive becomes in the address of the page that decodes it. */
const decoderAddress = (directive: string): string =>
    `https://admin.test/admin/cms/wysiwyg/directive/___directive/${btoa(directive).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ',')}/key/k1/`;

describe('the path of a file the media browser answers with', () => {
    const rows: readonly (readonly [string, string, string | null])[] = [
        ['a media address', 'https://shop.test/media/wysiwyg/menu/sale.jpg', 'wysiwyg/menu/sale.jpg'],
        ['a media address under a store’s own path', 'https://shop.test/en/media/wysiwyg/a.png', 'wysiwyg/a.png'],
        ['a media address whose folders are named media again', 'https://shop.test/media/wysiwyg/media/a.png', 'wysiwyg/media/a.png'],
        ['a directive', '{{media url="wysiwyg/menu/sale.jpg"}}', 'wysiwyg/menu/sale.jpg'],
        ['the address of the page that decodes a directive', decoderAddress('{{media url="wysiwyg/b.jpg"}}'), 'wysiwyg/b.jpg'],
        ['an address that holds no media folder', 'https://shop.test/skin/a.jpg', null],
        ['nothing at all', '', null],
    ];

    for (const [name, answer, path] of rows) {
        it(`is read from ${name}`, () => {
            assert.equal(mediaPathOf(answer), path);
        });
    }
});

/** A media browser the test plays by hand: it records how it was opened and lets the test act as the person. */
function fakeBrowser(): MediaBrowser & { opened: { url: string; options: MediaBrowserOptions }[] } {
    const opened: { url: string; options: MediaBrowserOptions }[] = [];

    return {
        opened,
        openDialog: (url: string, _width: number, _height: number, _title: string, options: MediaBrowserOptions): void => {
            opened.push({ url, options });
        },
    };
}

/** The element the adapter made for the browser to write into, by the id the browser was given. */
function targetOf(options: MediaBrowserOptions): HTMLInputElement {
    const element = document.getElementById(options.targetElementId);
    assert.ok(element instanceof HTMLInputElement, 'the adapter made an input for the browser');

    return element;
}

/** What the browser does once a person has chosen a file: fill the element in, then tell it so. */
function chooses(options: MediaBrowserOptions, answer: string): void {
    const target = targetOf(options);
    target.value = answer;
    target.dispatchEvent(new Event('change'));
}

describe('choosing a picture', () => {
    let time: FakeTime;
    const open = (browser: MediaBrowser, address: string | null = ADDRESS) => {
        time = fakeTime();

        return mediaBrowserPictures({
            address,
            browser: () => Promise.resolve(browser),
            document,
            timers: time.timers,
        });
    };

    afterEach(() => {
        document.body.replaceChildren();
    });

    it('opens the browser on the page’s own address for an element of its own, from the root of the gallery', async () => {
        const browser = fakeBrowser();
        const choosing = open(browser).choose(new AbortController().signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        chooses(first.options, '{{media url="wysiwyg/a.jpg"}}');
        await choosing;

        assert.ok(first.url.startsWith(ADDRESS), 'the address the document gave');
        assert.ok(first.url.includes(`target_element_id/${first.options.targetElementId}/`));
        assert.ok(/current_tree_path\/[^/]+\//.test(first.url), 'the browser reads where it opens from the address');
    });

    it('answers the path of the file a person chose, and takes its element away', async () => {
        const browser = fakeBrowser();
        const choosing = open(browser).choose(new AbortController().signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        chooses(first.options, 'https://shop.test/media/wysiwyg/menu/sale.jpg');

        assert.equal(await choosing, 'wysiwyg/menu/sale.jpg');
        assert.equal(document.getElementById(first.options.targetElementId), null);
    });

    it('answers nothing when the browser is closed with no file chosen, once the browser can no longer answer', async () => {
        const browser = fakeBrowser();
        const choosing = open(browser).choose(new AbortController().signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        first.options.closed();
        time.advance(60_000);

        assert.equal(await choosing, null);
        assert.equal(document.getElementById(first.options.targetElementId), null);
    });

    it('still takes the file a browser answers after it closed, which is how the gallery that fetches the file first behaves', async () => {
        const browser = fakeBrowser();
        const choosing = open(browser).choose(new AbortController().signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        first.options.closed();
        time.advance(3_000);
        targetOf(first.options).value = '{{media url="wysiwyg/late.jpg"}}';
        time.advance(1_000);

        assert.equal(await choosing, 'wysiwyg/late.jpg', 'though it says so only in the way of its own library');
    });

    it('answers nothing for an answer that is no file of the media folder', async () => {
        const browser = fakeBrowser();
        const choosing = open(browser).choose(new AbortController().signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        chooses(first.options, 'https://shop.test/skin/a.jpg');
        first.options.closed();
        time.advance(60_000);

        assert.equal(await choosing, null);
    });

    it('answers nothing, and leaves nothing behind, when the person leaves the screen while it is open', async () => {
        const browser = fakeBrowser();
        const controller = new AbortController();
        const choosing = open(browser).choose(controller.signal, () => undefined);
        await Promise.resolve();
        const [first] = browser.opened;
        assert.ok(first !== undefined);
        controller.abort();

        assert.equal(await choosing, null);
        assert.equal(document.getElementById(first.options.targetElementId), null);
    });

    it('fails when the browser cannot be loaded, and when the admin has no address for it', async () => {
        time = fakeTime();
        const pictures = mediaBrowserPictures({
            address: ADDRESS,
            browser: () => Promise.reject(new Error('no module')),
            document,
            timers: time.timers,
        });

        await assert.rejects(pictures.choose(new AbortController().signal, () => undefined), /no module/);
        await assert.rejects(open(fakeBrowser(), null).choose(new AbortController().signal, () => undefined), /media gallery/);
    });
});

describe('the media browser as the page’s module loader gives it', () => {
    it('is the module that answers with a way to open a dialog', async () => {
        const dialog = fakeBrowser();
        const loader = (names: readonly string[], ready: (...modules: readonly unknown[]) => void): void => {
            assert.deepEqual(names, ['mage/adminhtml/browser']);
            ready(dialog);
        };

        assert.ok((await amdMediaBrowser(loader)()) === dialog);
    });

    it('fails, naming the module, for a module that is no browser and for a loader that fails', async () => {
        await assert.rejects(amdMediaBrowser((_names, ready) => ready({ other: true }))(), /mage\/adminhtml\/browser/);
        await assert.rejects(amdMediaBrowser((_names, _ready, failed) => failed(new Error('404')))(), /mage\/adminhtml\/browser/);
    });
});
