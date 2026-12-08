import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

/** The theme's own category menu in the storefront's header. */
const THEME_MENU = 'nav.navigation';

test(
    'a menu created in the admin, published and placed with the console, shows in the storefront’s header in place of the theme’s menu, and deleting it in the admin brings the theme’s menu back',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, storefront }) => {
        await storefront.open('');
        await expect(storefront.page.locator(THEME_MENU), 'the storefront starts with the theme’s own menu').toHaveCount(1);

        await menusPage.openFromMenu();
        await menusPage.newMenu.open(menusPage.newMenuButton);
        const storeView = (await menusPage.newMenu.root.locator('.mega-menu-menus__store-name').first().innerText()).trim();

        await menusPage.newMenu.fill({ name: 'Admin flow published', place: 'header', storeViews: [storeView], startFrom: 'catalogue' });
        await menusPage.newMenu.create.click();
        await menusPage.page.waitForURL(/\/hryvinskyi_mega_menu\/editor\/index\//);
        await menusPage.openFromMenu();
        await expect(menusPage.row('Admin flow published'), 'the menu Create and open made is listed').toBeVisible();

        await shop.publish('admin-flow-published');
        await shop.placeInHeader('admin-flow-published');

        await storefront.open('');
        const menu = storefront.page.locator('nav.mm[data-mm="admin-flow-published"]');

        await expect(menu, 'the published menu is in the header').toHaveCount(1);
        await expect(storefront.page.locator(THEME_MENU), 'in place of the theme’s menu').toHaveCount(0);

        await menusPage.page.reload();
        await menusPage.admin.settled();
        await menusPage.expectListed();
        await menusPage.choose('Admin flow published', 'Delete');
        await menusPage.row('Admin flow published').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(menusPage.strip).toHaveText(SENTENCES.result.deletedFromOne('Admin flow published', storeView));

        await storefront.open('');

        await expect(storefront.page.locator(THEME_MENU), 'the theme’s menu is back with the next page').toHaveCount(1);
        await expect(storefront.page.locator('nav.mm[data-mm="admin-flow-published"]')).toHaveCount(0);
    },
);
