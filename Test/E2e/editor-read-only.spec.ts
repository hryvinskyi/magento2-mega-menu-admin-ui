import { ADMIN_TAG, Admin, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { MenusAdminPage } from './menus-admin-page';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'an admin whose role may see the menus and not change them opens the editor and reads the tree and the preview, and is offered nothing that changes the menu: no way to add with, no row to drag, no field to type in, no save, and — their role not letting them publish — no publishing at all',
    { tag: ADMIN_TAG },
    async ({ browser, menusPage, shop, viewers }) => {
        test.setTimeout(240_000);
        const menu = await shop.makeMenu({ name: 'Admin flow viewed', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());
        const viewer = await viewers.make();
        const context = await browser.newContext({ ignoreHTTPSErrors: true });

        try {
            const page = await context.newPage();
            const saves: string[] = [];

            page.on('request', request => {
                if (request.method() === 'POST') {
                    saves.push(new URL(request.url()).pathname);
                }
            });
            await page.goto(menusPage.admin.baseUrl);
            await page.locator('input[name="login[username]"]').fill(viewer.username);
            await page.locator('input[name="login[password]"]').fill(viewer.password);
            await page.locator('input[name="login[password]"]').press('Enter');
            await page.waitForURL(url => !url.pathname.includes('/auth/') && url.href.startsWith(menusPage.admin.baseUrl));

            // The module's entry of the admin menu is where a role without the rest of the admin finds it.
            const viewing = new MenusAdminPage(new Admin(page, menusPage.admin.baseUrl));

            await viewing.admin.open();
            await viewing.admin.follow(page.locator('[data-ui-id="menu-hryvinskyi-megamenuadminui-mega-menu"] > a'));
            await viewing.admin.follow(viewing.tabs.getByRole('link', { name: 'Menus', exact: true }));
            // A role that may not change menus has no New menu button, so the list is waited for by the row.
            await expect(viewing.row('Admin flow viewed')).toBeVisible();
            const editor = await EditorPage.pressRow(viewing, 'Admin flow viewed');

            await expect(page.getByText('You may see this menu but not change it. Nothing on this screen is saved.')).toBeVisible();
            expect(await editor.barNames(), 'the tree shows the bar').toEqual(['Alpha', 'Beta', 'Gamma']);
            await editor.previewReady();
            await expect(editor.preview.locator('.mm__bar > .mm__item > .mm__link'), 'the preview shows the bar').toHaveText(['Alpha', 'Beta', 'Gamma']);

            // What changes the menu is not offered: the way to add to it, the grip and the drag of a row.
            await expect(editor.addButton).toHaveCount(0);
            await expect(page.getByRole('button', { name: 'Save draft', exact: true }), 'nor is the saving').toHaveCount(0);
            // Publishing is a rule of its own, and this role holds neither: the header offers it nothing.
            await expect(page.getByRole('button', { name: 'Publish', exact: true }), 'nor is publishing').toHaveCount(0);
            await expect(editor.tree.locator('.mega-menu-tree__grip')).toHaveCount(0);
            await expect(editor.row('i_alpha')).toHaveAttribute('draggable', 'false');
            await expect(page.getByText('Space picks a part up')).toHaveCount(0);

            // A part is read in its form: each field says what it holds and has nothing to type in, and the lists that
            // add to a panel are not drawn.
            await editor.choose('i_beta');
            await expect(editor.form.getByRole('group', { name: 'Title', exact: true })).toHaveText('Beta');
            await expect(editor.form.getByRole('group', { name: 'Kind', exact: true })).toHaveText('Panel');
            await expect(editor.form.locator('input:enabled:not([readonly]), select:enabled, textarea:enabled:not([readonly])')).toHaveCount(0);
            await expect(editor.form.locator('button:enabled'), 'only the link to the part’s design remains available').toHaveText(['Design']);
            await expect(editor.form.getByRole('button', { name: 'Add a column' })).toHaveCount(0);
            await expect(editor.form.getByRole('button', { name: /^Remove/ })).toHaveCount(0);

            // Nothing is saved, however long the screen waits for something to save.
            await page.waitForTimeout(3_000);
            await expect(editor.strips).toHaveCount(0);
            expect(saves.filter(path => path.includes('/editor/')), 'the screen sent no save').toEqual([]);
            expect((await shop.draftOf(menu.id)).kids.map(part => part['id']), 'the draft is as it was').toEqual(['i_alpha', 'i_beta', 'i_gamma']);
        } finally {
            await context.close();
        }
    },
);
