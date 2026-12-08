import { test as base } from '@hryvinskyi/magento2-e2e';
import { MenusAdminPage } from './menus-admin-page';
import { MenusCatalogue } from './menus-catalogue';
import { MenusShop } from './menus-shop';
import { MenusViewers } from './menus-viewer';
import { SettingsAdminPage } from './settings-admin-page';

interface AdminFlowFixtures {
    /** The module's Menus page, reached the way a person reaches it. */
    menusPage: MenusAdminPage;
    /** The module's settings section under Stores › Configuration. */
    settingsPage: SettingsAdminPage;
    /** The shop's catalogue: the categories a test makes to search, add and list, given back once the test is over. */
    catalogue: MenusCatalogue;
    /** Admin users that may see the module's menus and change none, given back once the test is over. */
    viewers: MenusViewers;
    /** Deletes the menus a test made and gives the settings back once it is over, whether it passed or not; nothing a test reads. */
    tidy: undefined;
}

interface AdminFlowWorkerFixtures {
    shop: MenusShop;
}

/** The package's `test`, with the shop that holds the flows' menus and settings and the module's admin pages. */
export const test = base.extend<AdminFlowFixtures, AdminFlowWorkerFixtures>({
    shop: [
        async ({ magentoProject }, use) => {
            if (magentoProject === undefined) {
                throw new Error('The run names no Magento project, so no installation holds the menus.');
            }
            await use(new MenusShop(magentoProject.magentoRoot));
        },
        { scope: 'worker' },
    ],
    menusPage: async ({ admin }, use) => {
        await use(new MenusAdminPage(admin));
    },
    catalogue: async ({ magentoProject }, use) => {
        if (magentoProject === undefined) {
            throw new Error('The run names no Magento project, so no installation holds the catalogue.');
        }
        const catalogue = new MenusCatalogue(magentoProject.magentoRoot);

        // What a run that died left behind goes first, so a test starts from the catalogue the shop has.
        await catalogue.removeMade();
        await use(catalogue);
        await catalogue.removeMade();
    },
    viewers: async ({ magentoProject }, use) => {
        if (magentoProject === undefined) {
            throw new Error('The run names no Magento project, so no installation holds the admin users.');
        }
        const viewers = new MenusViewers(magentoProject.magentoRoot);

        await viewers.removeMade();
        await use(viewers);
        await viewers.removeMade();
    },
    settingsPage: async ({ admin }, use) => {
        const settingsPage = new SettingsAdminPage(admin);

        await use(settingsPage);
        await settingsPage.closeOpened();
    },
    tidy: [
        async ({ shop }, use) => {
            await use(undefined);
            await shop.removeMade();
            await shop.restoreSettings();
        },
        { auto: true },
    ],
});

/**
 * Prepares the calling file's flows: they run one after another on the shop, which is opened before the first one and
 * given back as it was after the last one. The flows share the shop's menus and settings, so no two files of them run
 * at the same time, in this run or another one on this machine. A trace would keep the admin's session cookie.
 */
export function onTheMenusShop(): void {
    test.describe.configure({ mode: 'default' });
    test.use({ trace: 'off' });
    test.beforeAll(async ({ shop }) => {
        // Waiting for another file's flows to give the shop back is part of opening it.
        test.setTimeout(2_460_000);
        await shop.open();
    });
    test.afterAll(async ({ shop }) => {
        test.setTimeout(120_000);
        await shop.close();
    });
}
