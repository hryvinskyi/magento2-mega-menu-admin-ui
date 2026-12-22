/**
 * The English the Menus page shows to an admin whose language is English, written out here so a flow reads the page the
 * way a person does. The island's own tests assert which sentence shows for which situation; a flow asserts that the
 * sentence reaches the real page.
 */
export const SENTENCES = {
    emptyTitle: 'No menu yet',
    cardWithoutMenus: 'The storefront shows the theme’s own menu.',
    cardCount: (menus: number, live: number): string => `${String(menus)} ${menus === 1 ? 'menu' : 'menus'}. ${String(live)} live.`,

    fault: {
        nameMissing: 'A menu needs a name.',
        noStoreView: 'Pick at least one store view, or choose “Where I put it”.',
        identifierTaken: (identifier: string): string => `There is a menu with the identifier ${identifier} already. Pick another name.`,
    },

    question: {
        live: (storeViews: string): string =>
            `It is live in ${storeViews}. Deleting it puts the theme’s own menu back there with the next page, and removes its versions and its schedule. Export it first if you may want it back.`,
        never: 'It was never published, so nothing changes on the storefront. Its versions are removed with it.',
        unplaced:
            'No header shows it, so no header changes. A widget that prints it will print nothing. Its versions and its schedule are removed with it.',
    },

    result: {
        created: (name: string): string => `“${name}” was created as a draft. The storefront is unchanged.`,
        copied: (name: string): string =>
            `“${name}” was copied with its live version. The copy is a draft and is not placed in any store view.`,
        copiedDraft: (name: string): string => `“${name}” was copied. The copy is a draft and is not placed in any store view.`,
        renamed: (name: string, identifier: string): string =>
            `Renamed to “${name}”. The identifier, ${identifier}, stays as it is, so nothing that refers to it breaks.`,
        deleted: (name: string): string => `“${name}” was deleted.`,
        deletedFromOne: (name: string, storeView: string): string => `“${name}” was deleted. ${storeView} shows the theme’s own menu again.`,
        exported: (name: string, file: string): string => `“${name}” was exported with its versions as ${file}.`,
        exportedAll: (menus: number, file: string): string =>
            `${String(menus)} ${menus === 1 ? 'menu was' : 'menus were'} exported with ${menus === 1 ? 'its versions' : 'their versions'} as ${file}.`,
        imported: (name: string, versions: string, links: string): string =>
            `“${name}” arrived with ${versions} and ${links}. It is a draft and is not placed in any store view.`,
    },

    import: {
        notAMenuExportTitle: 'This is not a menu export.',
        notAMenuExportText: (firstMember: string): string =>
            `Nothing was changed. A menu export is a JSON file that starts with "mega_menu_export" and a format number; this file starts with "${firstMember}". A menu from another module or another shop system has to be rebuilt here: “Start from the catalogue” gets most of the way.`,
        noFile: 'No file chosen yet',
        missingLinks: (links: number): string =>
            links === 1
                ? '1 link leads to a thing this shop does not have'
                : `${String(links)} links lead to things this shop does not have`,
        category: (urlKey: string): string => `Category “${urlKey}”`,
        leaveOut: 'Leave the link out',
        keepAddress: 'Keep as an address',
        leaveOutEffect: 'The link is not imported.',
        keepAddressEffect: (address: string): string =>
            `Imported as the address ${address}. It will fail the link check until that page exists.`,
        note: 'It arrives as a new menu that is not published and not placed anywhere. Nothing on the storefront changes until you publish it.',
    },

    settings: {
        hoverDelayRefused: 'Enter a whole number of milliseconds from 0 to 1000.',
        oneCorrection: 'The configuration was not saved. One field needs a correction; it is marked below.',
        switchedOff:
            'Mega Menu is switched off. Every store view shows its theme’s own menu; the menus, their versions and their schedules are kept.',
    },
} as const;
