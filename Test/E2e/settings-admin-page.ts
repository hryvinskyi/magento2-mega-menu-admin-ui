import { expect } from '@hryvinskyi/magento2-e2e';
import type { Admin, Locator, Page } from '@hryvinskyi/magento2-e2e';

/** The groups of the module's section, by the id Magento gives them and the name they carry. */
const GROUPS = {
    general: 'General',
    loading: 'Loading',
    versions: 'Versions',
} as const;

export type SettingsGroup = keyof typeof GROUPS;

/** The module's settings section under Stores › Configuration, in the default scope. */
export class SettingsAdminPage {
    readonly admin: Admin;
    private readonly opened: SettingsGroup[] = [];

    constructor(admin: Admin) {
        this.admin = admin;
    }

    get page(): Page {
        return this.admin.page;
    }

    /** The configuration page's save button. */
    get save(): Locator {
        return this.page.getByRole('button', { name: 'Save Config', exact: true });
    }

    /** The row of a setting, by its label. */
    row(label: string): Locator {
        return this.page.getByRole('row', { name: new RegExp(`^(\\[[A-Z ]+\\] )?${label} `) });
    }

    /** The text field "Hover Opens After". */
    get hoverDelay(): Locator {
        return this.page.getByRole('textbox', { name: /Hover Opens After/ });
    }

    /** The select "Enabled". */
    get enabled(): Locator {
        return this.page.getByRole('combobox', { name: /Enabled/ });
    }

    /** Opens a group of the section, which the admin keeps closed until a person opens it. */
    async open(group: SettingsGroup): Promise<void> {
        const body = this.page.getByRole('group', { name: GROUPS[group], exact: true });

        if (await body.isVisible()) {
            return;
        }
        await this.page.locator(`a[href="#hryvinskyi_mega_menu_${group}-link"]`).click();
        await expect(body).toBeVisible();
        this.opened.push(group);
    }

    /** Closes the groups this page object opened, so the admin keeps them as it found them. */
    async closeOpened(): Promise<void> {
        for (const group of this.opened.splice(0)) {
            const body = this.page.getByRole('group', { name: GROUPS[group], exact: true });

            if (await body.isVisible()) {
                await this.page.locator(`a[href="#hryvinskyi_mega_menu_${group}-link"]`).click();
                await expect(body).toBeHidden();
            }
        }
    }

    /** Saves the section and waits until the page has loaded again. */
    async saveConfig(): Promise<void> {
        await this.save.click();
        await this.admin.settled();
    }
}
