import { randomUUID } from 'node:crypto';
import { ADMIN_TAG, expect } from '@hryvinskyi/magento2-e2e';
import { BLOCK_KINDS, EditorPage } from './editor-page';
import { plainItem } from './editor-trees';
import { onTheMenusShop, test as menusTest } from './menus-admin-test';
import { runInShop, shellWord } from './shop-shell';

onTheMenusShop();

// The gallery lists wysiwyg, while the catalogue fixture keeps its pictures under mega_menu.
const test = menusTest.extend<{ galleryPicture: string }>({
    galleryPicture: async ({ catalogue, magentoProject }, use) => {
        if (!magentoProject) throw new Error('The gallery needs a Magento project.');
        const file = `admin-flow-${randomUUID()}.png`;
        const source = await catalogue.makePicture(file);
        const destination = `pub/media/wysiwyg/${file}`;
        await runInShop(magentoProject.magentoRoot, [
            'mkdir -p pub/media/wysiwyg',
            `cp ${shellWord('pub/media/' + source)} ${shellWord(destination)}`,
        ].join('\n'));
        try {
            await use(file);
        } finally {
            await runInShop(magentoProject.magentoRoot, `rm -f ${shellWord(destination)} ${shellWord('pub/media/.thumbs/wysiwyg/' + file)}`);
        }
    },
});

test(
    'each of the six kinds of block is added to a panel’s column and filled in, and the preview prints each one; a block the engine refuses is named on the screen until it is mended',
    { tag: ADMIN_TAG },
    async ({ menusPage, shop, catalogue, galleryPicture }) => {
        test.setTimeout(240_000);
        const { parent: target } = await catalogue.makeGroup({
            name: 'Admin flow Block target',
            children: [{ name: 'Admin flow Block child', buyable: true }],
        });
        const staticBlock = await catalogue.makeStaticBlock('admin-flow-block', 'Admin flow block words');
        const filterable = await catalogue.findFilterable();
        const selling = await catalogue.findSelling(3);
        const menu = await shop.makeMenu({ name: 'Admin flow blocks', place: 'header', seed: 'empty', live: false });
        await shop.setDraft(menu.id, {
            v: 1,
            kids: [{ ...plainItem('i_panel', 'Panel', '/panel'), sub: 'mega', kids: [{ id: 'c_panel', k: 'col', w: 6, kids: [] }] }],
        });
        const editor = await EditorPage.openFromRow(menusPage, 'Admin flow blocks');
        const form = editor.form;

        const page = await editor.addRefusedCmsBlock('c_panel', staticBlock);

        await form.getByLabel('Heading').fill('Admin flow page heading');
        await editor.expectSaved();
        await expect(editor.strips).toHaveCount(0);

        const categories = await editor.addBlock('c_panel', BLOCK_KINDS.categories);

        await form.getByLabel('Heading').fill('Admin flow categories heading');
        await form.getByLabel('Subcategories of', { exact: true }).selectOption(String(target.id));

        const links = await editor.addBlock('c_panel', BLOCK_KINDS.links);

        await form.getByLabel('Heading').fill('Admin flow links heading');
        // The block's own settings list its links, and it stays open while they are added.
        await form.getByLabel('Add a link to').selectOption(`cat:${String(target.id)}`);
        await expect(form.getByRole('button', { name: target.name, exact: true })).toBeVisible();
        await expect(editor.paneKind).toHaveText(BLOCK_KINDS.links);

        const filter = await editor.addBlock('c_panel', BLOCK_KINDS.filter);

        await form.getByLabel('Heading').fill('Admin flow filter heading');
        await form.getByLabel('Attribute', { exact: true }).selectOption(filterable.attribute);
        await form.getByLabel('In the category').selectOption(String(filterable.categoryId));
        await expect(editor.printed(filter).locator('a').first(), 'the filter link selects a value of the chosen attribute').toHaveAttribute(
            'href',
            new RegExp('[?&]' + filterable.attribute + '=[0-9]+(?:&|$)'),
        );

        const banner = await editor.addBlock('c_panel', BLOCK_KINDS.banner, async () => {
            const gallery = editor.page.locator('.media-gallery-modal');
            await gallery.getByText('wysiwyg', { exact: true }).click();
            await gallery.getByAltText(galleryPicture, { exact: true }).click();
            await gallery.getByRole('button', { name: 'Add Selected', exact: true }).click();
            await expect(gallery).toBeHidden();
        });

        await editor.openMore();
        await form.getByLabel('Width', { exact: true }).fill('300');
        await form.getByLabel('Height', { exact: true }).fill('200');

        const products = await editor.addBlock('c_panel', BLOCK_KINDS.products);

        await form.getByLabel('Heading').fill('Admin flow products heading');
        await form.getByRole('radio', { name: /^Newest first/ }).check();
        await form.getByLabel('From the category').selectOption(String(selling));
        await form.getByRole('group', { name: 'How many' }).getByRole('button', { name: '3' }).click();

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
