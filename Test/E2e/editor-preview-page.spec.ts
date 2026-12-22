import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

/** The width below which the shop's theme draws its menu as a phone's drawer rather than as a bar. */
const PHONE_BELOW_PX = 768;

/** What the storefront inside the frame says about itself, and where its bar's items are drawn. */
interface Rendered {
    /** The width the storefront is laid out at, which is the window the theme chooses its layout from. */
    readonly viewport: number;
    /** One entry of the bar: what it reads and where it is. */
    readonly items: readonly { readonly text: string; readonly x: number; readonly y: number }[];
}

test(
    'the storefront in the preview is laid out at a desktop width and scaled into the column, so the bar’s items stand in one row however narrow the column is',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        const menu = await shop.makeMenu({ name: 'Admin flow preview width', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow preview width');

        await editor.page.setViewportSize({ width: 1280, height: 900 });
        await editor.previewReady();
        const drawn = await editor.frame.boundingBox();

        expect(drawn === null ? 0 : drawn.width, 'the frame is drawn narrower than the width the theme keeps its bar at')
            .toBeLessThan(PHONE_BELOW_PX);

        const rendered: Rendered = await editor.preview.locator('nav.mm').evaluate(nav => ({
            viewport: nav.ownerDocument.documentElement.clientWidth,
            items: Array.from(nav.querySelectorAll('.mm__bar > .mm__item')).map(item => {
                const box = item.getBoundingClientRect();

                return { text: item.querySelector(':scope > .mm__link')?.textContent?.trim() ?? '', x: box.x, y: box.y };
            }),
        }));

        expect(rendered.viewport, 'the storefront is laid out at a desktop width, whatever the column’s is')
            .toBeGreaterThanOrEqual(PHONE_BELOW_PX);
        expect(rendered.items.map(item => item.text), 'the bar holds the draft’s items').toEqual(['Alpha', 'Beta', 'Gamma']);
        expect(
            new Set(rendered.items.map(item => Math.round(item.y))).size,
            'and draws them in one row, as a bar, rather than one under another',
        ).toBe(1);
        expect(
            rendered.items.map(item => Math.round(item.x)),
            'each one after the one before it',
        ).toEqual([...rendered.items.map(item => Math.round(item.x))].sort((one, other) => one - other));
    },
);

test(
    'the preview keeps the store header and draft menu without the home page, cart or footer, and clicking the logo stays in the preview',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        test.setTimeout(240_000);
        const menu = await shop.makeMenu({ name: 'Admin flow preview page', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());

        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow preview page');
        await editor.previewReady();
        const inside = editor.preview;

        await expect(inside.locator('header.page-header a.logo img'), 'the store view’s own logo is in the render').toBeAttached();
        await expect(inside.locator('header.page-header #search'), 'and its own search').toBeAttached();
        await expect(
            inside.locator('.nav-sections nav.mm'),
            'and the draft stands in the place the header keeps for a menu',
        ).toBeAttached();
        await expect(
            inside.locator('.nav-sections nav.navigation'),
            'with the theme’s own category menu out of the way, so the two are not read as one',
        ).toHaveCount(0);
        await expect(inside.locator('.nav-sections nav.mm .mm__bar > .mm__item > .mm__link')).toHaveText(['Alpha', 'Beta', 'Gamma']);
        await expect(inside.locator('main#maincontent, .cms-home, .cms-index-index')).toHaveCount(0);
        await expect(inside.locator('.minicart-wrapper, [data-block="minicart"]')).toHaveCount(0);
        await expect(inside.locator('footer.page-footer')).toHaveCount(0);

        // Nothing in the render leads anywhere: the person is looking at a menu, not browsing the shop.
        await expect(inside.getByRole('button', { name: 'Reject all' })).toHaveCount(0);
        const body = inside.locator('body');
        const addressBefore = await body.evaluate(element => element.ownerDocument.location.href);

        await inside.locator('header.page-header a.logo').click();
        await editor.page.waitForTimeout(2_000);

        expect(
            await body.evaluate(element => element.ownerDocument.location.href) === addressBefore,
            'the frame still shows the render it showed',
        ).toBe(true);
        await expect(inside.locator('nav.mm'), 'and the menu is still in it').toBeAttached();
    },
);
