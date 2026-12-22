import { php, runInShop } from './shop-shell';

/** The menu each store view's header shows, by the store view's id. */
export type ShopHeaders = Readonly<Record<string, number>>;

const SLOTS = '$slots = $objects->get(\\Hryvinskyi\\MegaMenu\\Model\\Menu\\HeaderSlotsInterface::class);';

/** The headers a text of JSON or a record on the disk names: whole numbers only, since they go into a script. */
export function headersIn(value: unknown): ShopHeaders {
    const headers: Record<string, number> = {};

    if (typeof value === 'object' && value !== null) {
        for (const [storeId, menuId] of Object.entries(value)) {
            if (/^\d+$/.test(storeId) && Number.isInteger(menuId)) {
                headers[storeId] = Number(menuId);
            }
        }
    }

    return headers;
}

/** The menus the shop's headers show now. */
export async function shopHeaders(magentoRoot: string): Promise<ShopHeaders> {
    return headersIn(JSON.parse((await runInShop(magentoRoot, php([
        '$placed = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\HeaderPlacementInterface::class);',
        '$headers = [];',
        'foreach ($objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getStores() as $store) {',
        '    $headers[(int) $store->getId()] = $placed->menuIdOf((int) $store->getId());',
        '}',
        'echo json_encode((object) array_filter($headers));',
    ].join('\n')))).trim()));
}

/** The script that takes the menus out of the headers they stand in, so each store view shows its theme's own menu. */
export function freeing(headers: ShopHeaders): string {
    return Object.keys(headers).length === 0 ? '' : php([
        SLOTS,
        ...Object.entries(headers).map(([storeId, menuId]) => `$slots->free(${String(menuId)}, [${storeId}]);`),
    ].join('\n'));
}

/** The script that puts each menu that is still there back in the header it stood in. */
export function givingBack(headers: ShopHeaders): string {
    return Object.keys(headers).length === 0 ? '' : php([
        SLOTS,
        '$there = [];',
        'foreach ($objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\MenuRepositoryInterface::class)->getList() as $menu) {',
        '    $there[] = $menu->getId();',
        '}',
        ...Object.entries(headers).map(([storeId, menuId]) =>
            `in_array(${String(menuId)}, $there, true) && $slots->assign(${String(menuId)}, [${storeId}]);`),
    ].join('\n'));
}
