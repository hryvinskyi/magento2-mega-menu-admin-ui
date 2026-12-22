import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { EditorPage } from './editor-page';
import { threeItems } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

/** The menu that holds the store view's header before the one under test is published. */
const HOLDER = 'Admin flow publish holder';

test(
    'the editor’s header publishes the menu: while the shop refuses the draft on the screen the header says there is something unsaved, and asking to publish offers nothing and says what has to come first; once it is stored the offer says which store views will show this menu and which menu loses a header before it acts, publishes nothing when it is left, and when it is taken the screen says where the menu is live and the storefront of that store view shows this menu',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, storefront, catalogue }) => {
        test.setTimeout(300_000);
        const block = await catalogue.makeStaticBlock('admin-flow-publish-block', 'Admin flow publish words');
        const holder = await shop.makeMenu({ name: HOLDER, place: 'header', seed: 'empty', live: false });
        await shop.setDraft(holder.id, { v: 1, kids: threeItems().kids.slice(0, 1) });
        await shop.publish(holder.code);
        const menu = await shop.makeMenu({ name: 'Admin flow published here', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, threeItems());

        await storefront.open('');
        await expect(
            storefront.page.locator(`nav.mm[data-mm="${holder.code}"]`),
            'the store view’s header starts with the other menu in it',
        ).toHaveCount(1);

        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow published here');
        const publish = editor.page.getByRole('button', { name: 'Publish', exact: true });
        const unsaved = editor.page.getByText('Unsaved changes', { exact: true });

        await expect(publish, 'a stored draft may be published').toBeEnabled();

        await editor.addRefusedCmsBlock('c_beta', block);

        await expect(unsaved, 'the header says the draft holds something the shop has not got').toBeVisible();

        await publish.click();

        await expect(editor.strips.filter({ hasText: 'The draft has to be saved first.' }), 'asking to publish says what has to come first')
            .toHaveCount(1);
        await expect(editor.page.getByRole('dialog', { name: 'Publish this menu' }), 'and offers nothing to publish').toHaveCount(0);

        await editor.form.getByLabel('Heading').fill('Admin flow publish heading');
        await editor.expectSaved();
        await expect(editor.strips).toHaveCount(0);

        await expect(unsaved, 'once the shop has it the header says nothing is unsaved').toHaveCount(0);
        await expect(publish, 'and publishing is offered').toBeEnabled();

        await publish.click();
        const drawer = editor.page.getByRole('dialog', { name: 'Publish this menu' });

        await expect(drawer.getByText('Now', { exact: true })).toBeVisible();
        await expect(drawer.locator('.mega-menu-editor__takeovers li'), 'one line for each store view that will show this menu')
            .toHaveCount(1);
        await expect(
            drawer.locator('.mega-menu-editor__takeovers li'),
            'saying which menu loses the header of that store view',
        ).toContainText(`instead of “${HOLDER}”, which loses it.`);

        await drawer.getByRole('button', { name: 'Cancel', exact: true }).click();

        await expect(drawer).toHaveCount(0);
        await storefront.open('');
        await expect(
            storefront.page.locator(`nav.mm[data-mm="${holder.code}"]`),
            'leaving the drawer publishes nothing: the header is the other menu’s still',
        ).toHaveCount(1);

        await publish.click();
        await editor.page.getByRole('dialog', { name: 'Publish this menu' })
            .getByRole('button', { name: 'Publish now', exact: true }).click();

        await expect(editor.strips, 'the screen says where the menu is live').toContainText('Published. The regular menu is live in ');

        await storefront.open('');
        await expect(
            storefront.page.locator(`nav.mm[data-mm="${menu.code}"]`),
            'and the storefront of that store view shows this menu',
        ).toHaveCount(1);
        await expect(
            storefront.page.locator(`nav.mm[data-mm="${holder.code}"]`),
            'in place of the one that held the header',
        ).toHaveCount(0);
    },
);
