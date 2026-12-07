import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

test(
    'Content › Elements › Mega Menu opens the Menus page under the tabs Menus and Settings, which says there is no menu yet',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        expect(await shop.identifiers(), 'the shop holds no menu of its own, which is what the empty page shows').toEqual([]);

        await menusPage.openFromMenu();

        await expect(menusPage.title).toBeVisible();
        await expect(menusPage.tabs.getByRole('link', { name: 'Menus', exact: true })).toHaveAttribute('aria-current', 'page');
        await expect(menusPage.tabs.getByRole('link', { name: 'Settings', exact: true })).not.toHaveAttribute('aria-current', 'page');

        await expect(menusPage.card.getByText(SENTENCES.emptyTitle, { exact: true })).toBeVisible();
        await expect(menusPage.card.getByText(SENTENCES.cardWithoutMenus, { exact: true })).toBeVisible();
        await expect(menusPage.card.getByRole('button', { name: 'Start from the catalogue' })).toBeVisible();
    },
);
