import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

test(
    'the Menus tab opens the list and is marked as the page the admin is on',
    { tag: ADMIN_TAG },
    async ({ menusPage }) => {
        await menusPage.openFromMenu();

        await expect(menusPage.title).toBeVisible();
        await expect(menusPage.tabs.getByRole('link', { name: 'Menus', exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(menusPage.tabs.getByRole('link', { name: 'Settings', exact: true })).not.toHaveAttribute('aria-current', 'page');
    },
);

test(
    'a shop with no menu is told that the storefront shows the theme’s own and is offered a start from the catalogue',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        test.skip((await shop.identifiers()).length > 0, 'This shop has menus of its own, and the flows do not remove them.');

        await menusPage.openFromMenu();

        await expect(menusPage.card.getByText(SENTENCES.emptyTitle, { exact: true })).toBeVisible();
        await expect(menusPage.card.getByText(SENTENCES.cardWithoutMenus, { exact: true })).toBeVisible();
        await expect(menusPage.card.getByRole('button', { name: 'Start from the catalogue' })).toBeVisible();
    },
);
