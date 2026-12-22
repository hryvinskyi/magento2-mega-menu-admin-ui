import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { onTheMenusShop, test } from './menus-admin-test';
import { SENTENCES } from './sentences';

onTheMenusShop();

test(
    'a menu started from the catalogue for one store view is created with Create and open, which opens its editor with the catalogue’s group in the bar, and is then listed as a draft with the identifier its name comes to',
    { tag: ADMIN_TAG },
    async ({ menusPage }) => {
        await menusPage.openFromMenu();
        await menusPage.newMenu.open(menusPage.newMenuButton);

        const storeView = (await menusPage.newMenu.root.locator('.mega-menu-menus__store-name').first().innerText()).trim();

        await menusPage.newMenu.fill({ name: 'Admin flow created', place: 'header', storeViews: [storeView], startFrom: 'catalogue' });
        await expect(menusPage.newMenu.nameHelp, 'the drawer works the identifier out from the name').toContainText('admin-flow-created');

        await menusPage.newMenu.create.click();

        await menusPage.page.waitForURL(/\/hryvinskyi_mega_menu\/editor\/index\//);
        const editor = new EditorPage(menusPage.page);

        await editor.expectLoaded();
        expect(await editor.barNames(), 'the editor opens on the bar the catalogue gave the menu').toHaveLength(1);

        await menusPage.openFromMenu();
        const row = menusPage.row('Admin flow created');

        await expect(row.locator('.hui-badge', { hasText: 'admin-flow-created' }), 'the identifier worked out from the name').toBeVisible();
        await expect(row.getByText('Draft', { exact: true })).toBeVisible();
        await expect(row.locator('.mega-menu-menus__where')).toContainText(`Header · ${storeView}`);
        const listed = await menusPage.listed();
        await expect(menusPage.card).toContainText(SENTENCES.cardCount(listed.menus, listed.live));
    },
);

test(
    'a form with no name and no store view sends nothing and shows both faults; an identifier another menu took meanwhile is refused with its own',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop }) => {
        await menusPage.openFromMenu();
        await menusPage.newMenu.open(menusPage.newMenuButton);

        await menusPage.newMenu.name.fill('');
        await menusPage.newMenu.create.click();

        await expect(menusPage.newMenu.faults.filter({ hasText: SENTENCES.fault.nameMissing })).toBeVisible();
        await expect(menusPage.newMenu.faults.filter({ hasText: SENTENCES.fault.noStoreView })).toBeVisible();
        expect(menusPage.postsTo('menus/create'), 'a form with a fault is not sent').toBe(0);

        // The page's list does not hold this menu, so only the server knows the identifier is taken.
        await shop.makeMenu({ name: 'Admin flow taken', place: 'manual', seed: 'empty', live: false });
        await menusPage.newMenu.fill({ name: 'Admin flow taken', place: 'manual', storeViews: [], startFrom: 'nothing' });
        await menusPage.newMenu.create.click();

        await expect(menusPage.newMenu.faults.filter({ hasText: SENTENCES.fault.identifierTaken('admin-flow-taken') })).toBeVisible();
        expect(menusPage.postsTo('menus/create'), 'the server was asked once, and refused').toBe(1);
        await expect(menusPage.newMenu.root, 'the drawer stays open on the refusal').toBeVisible();
    },
);
