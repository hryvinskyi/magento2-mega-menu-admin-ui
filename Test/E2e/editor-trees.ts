import type { DraftDocument } from './menus-shop';

/** An item of the bar that leads to an address of the shop and opens nothing. */
export function plainItem(id: string, title: string, address: string): Record<string, unknown> {
    return { id, k: 'item', t: { '*': title }, link: { k: 'url', u: address } };
}

/** A bar of three items, the second of which opens a panel with one column holding one list of links. */
export function threeItems(): DraftDocument {
    return {
        v: 1,
        kids: [
            plainItem('i_alpha', 'Alpha', '/alpha'),
            {
                ...plainItem('i_beta', 'Beta', '/beta'),
                sub: 'mega',
                kids: [
                    {
                        id: 'c_beta',
                        k: 'col',
                        w: 3,
                        kids: [{
                            id: 'b_help',
                            k: 'links',
                            t: { '*': 'Help' },
                            kids: [{ id: 'l_contact', k: 'link', t: { '*': 'Contact' }, link: { k: 'url', u: '/contact' } }],
                        }],
                    },
                ],
            },
            plainItem('i_gamma', 'Gamma', '/gamma'),
        ],
    };
}
