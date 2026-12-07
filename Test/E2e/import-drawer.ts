import type { Locator, Page } from '@hryvinskyi/magento2-e2e';

/** The drawer "Import a menu", over the list. */
export class ImportDrawer {
    private readonly page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    get root(): Locator {
        return this.page.getByRole('dialog', { name: 'Import a menu' });
    }

    /** The card that names the chosen file, with its size and where it came from. */
    get file(): Locator {
        return this.root.locator('.mega-menu-menus__file');
    }

    /** What the file holds: a list of each fact and its value. */
    get facts(): Locator {
        return this.root.locator('dl.mega-menu-menus__facts');
    }

    /** The notice that says why the file cannot be imported. */
    get refusal(): Locator {
        return this.root.getByRole('alert');
    }

    /** One entry for each link this shop does not have. */
    get missingLinks(): Locator {
        return this.root.locator('li.mega-menu-menus__miss');
    }

    get run(): Locator {
        return this.root.getByRole('button', { name: 'Import as a draft', exact: true });
    }

    get cancel(): Locator {
        return this.root.getByRole('button', { name: 'Cancel', exact: true });
    }

    async open(button: Locator): Promise<void> {
        await button.click();
        await this.root.waitFor();
    }

    /** Chooses a file through the drawer's file input, as a person does through the browser's file dialog. */
    async choose(filePath: string): Promise<void> {
        await this.root.locator('input[type="file"]').setInputFiles(filePath);
    }

    /** One of the two ways to deal with a missing link, as the button of its entry. */
    choice(link: Locator, way: string): Locator {
        return link.getByRole('button', { name: way, exact: true });
    }
}
