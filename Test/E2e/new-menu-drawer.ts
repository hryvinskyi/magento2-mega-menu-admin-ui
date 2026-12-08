import type { Locator, Page } from '@hryvinskyi/magento2-e2e';

/** What a person fills in on the drawer "New menu". */
export interface NewMenuForm {
    readonly name: string;
    readonly place: 'header' | 'manual';
    /** The store views to tick, by name. */
    readonly storeViews: readonly string[];
    readonly startFrom: 'catalogue' | 'nothing';
}

const PLACES = { header: /^The header/, manual: /^Where I put it/ } as const;
const STARTS = { catalogue: /^The catalogue/, nothing: /^Nothing/ } as const;

/** The drawer "New menu", over the list. */
export class NewMenuDrawer {
    private readonly page: Page;

    constructor(page: Page) {
        this.page = page;
    }

    get root(): Locator {
        return this.page.getByRole('dialog', { name: 'New menu' });
    }

    get name(): Locator {
        return this.root.getByRole('textbox', { name: 'Name' });
    }

    /** The line under the name that says which identifier the name comes to. */
    get nameHelp(): Locator {
        return this.root.locator('.hui-field__help');
    }

    /** The faults the drawer shows, each tied to its field. */
    get faults(): Locator {
        return this.root.getByRole('alert');
    }

    /** The button that creates the menu and opens its editor. */
    get create(): Locator {
        return this.root.getByRole('button', { name: 'Create and open', exact: true });
    }

    storeView(name: string): Locator {
        return this.root.getByRole('checkbox', { name, exact: true });
    }

    async open(button: Locator): Promise<void> {
        await button.click();
        await this.root.waitFor();
    }

    /** Fills the form in; the place and the start are chosen only when they differ from what the drawer offers. */
    async fill(form: NewMenuForm): Promise<void> {
        await this.name.fill(form.name);
        await this.root.getByRole('radio', { name: PLACES[form.place] }).check();
        for (const storeView of form.storeViews) {
            await this.storeView(storeView).check();
        }
        await this.root.getByRole('radio', { name: STARTS[form.startFrom] }).check();
    }
}
