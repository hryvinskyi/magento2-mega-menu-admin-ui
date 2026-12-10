import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { BLOCK_KINDS, EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test } from './menus-admin-test';

onTheMenusShop();

test(
    'each of the six kinds of block is added to a panel’s column and filled in, and the preview prints each one; a block the engine refuses is named on the screen until it is mended',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue }) => {
        test.setTimeout(240_000);
        const target = await catalogue.makeCategory('Admin flow Block target');
        const staticBlock = await catalogue.makeStaticBlock('admin-flow-block', 'Admin flow block words');
        const picture = await catalogue.makePicture('admin-flow-banner.png');
        const filterable = await catalogue.findFilterable();
        const menu = await shop.makeMenu({ name: 'Admin flow blocks', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, {
            v: 1,
            kids: [{ ...plainItem('i_panel', 'Panel', '/panel'), sub: 'mega', kids: [{ id: 'c_panel', k: 'col', w: 6, kids: [] }] }],
        });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow blocks');
        const form = editor.form;

        // A block the engine refuses for what it lacks is named, and mending it is all it takes to save.
        const page = await editor.addBlock('c_panel', BLOCK_KINDS.page);

        await expect(editor.strips).toContainText(/^Not saved: the menu is not complete at kids\[0\]\.kids\[0\]\.kids\[0\]\.ident\./, {
            timeout: 15_000,
        });
        await form.getByLabel('Heading').fill('Admin flow page heading');
        await form.getByLabel('Identifier of the block').fill(staticBlock);
        await editor.expectSaved();

        const categories = await editor.addBlock('c_panel', BLOCK_KINDS.categories);

        await form.getByLabel('Heading').fill('Admin flow categories heading');
        await form.getByLabel('Category', { exact: true }).first().selectOption({ label: 'The top of the catalogue' });

        const links = await editor.addBlock('c_panel', BLOCK_KINDS.links);

        await form.getByLabel('Heading').fill('Admin flow links heading');
        // A block of links holds one kind of part, so its row's menu adds a link straight away; the link is then
        // pointed at the category in its own settings.
        const link = await editor.idAdded(async () => editor.takeOffer(links, 'Add Link'));

        await editor.choose(link);
        await form.getByLabel('Leads to').selectOption({ label: 'A category' });
        await form.getByLabel('The category', { exact: true }).fill(String(target.id));

        const banner = await editor.addBlock('c_panel', BLOCK_KINDS.banner);

        await form.getByLabel('File below the menu folder of the media folder').fill(picture);
        await form.getByLabel('Width it is shown at').fill('300');
        await form.getByLabel('Height it is shown at').fill('200');

        const filter = await editor.addBlock('c_panel', BLOCK_KINDS.filter);

        await form.getByLabel('Heading').fill('Admin flow filter heading');
        await form.getByLabel('Code of the attribute').fill(filterable.attribute);
        await form.getByLabel('Category the links lead into').selectOption({ label: 'A category' });
        await form.getByLabel('The category', { exact: true }).fill(String(filterable.categoryId));

        const products = await editor.addBlock('c_panel', BLOCK_KINDS.products);

        await form.getByLabel('Heading').fill('Admin flow products heading');
        await form.getByLabel('Products shown').selectOption({ index: 1 });
        await form.getByLabel('Category they come from').selectOption({ label: 'The top of the catalogue' });
        await form.getByLabel('How many').fill('3');

        await editor.expectSaved();
        await editor.previewReady();

        // Every part is found in the preview by the identifier the tree gives it, each with something printed in it.
        await expect(editor.printed(page).locator('.mm__cms'), 'the static block prints its content').toContainText('Admin flow block words');
        await expect(editor.printed(categories).locator('a').first(), 'the category block prints links').toBeAttached();
        await expect(editor.printed(links).locator('a', { hasText: target.name }), 'the links block prints its link').toBeAttached();
        await expect(editor.printed(banner).locator('img'), 'the banner prints its picture, made from the media folder').toHaveAttribute(
            'src',
            /mega_menu\/cache\//,
        );
        await expect(editor.printed(filter).locator('a').first(), 'the filter block prints a link for a value').toBeAttached();
        await expect(editor.printed(products).locator('.mm__product'), 'the products block prints its three products').toHaveCount(3);
    },
);
