import { CLEAN_CACHES, php, runInShop } from './shop-shell';

/**
 * Every category a flow makes carries this in its name, so what the flows leave behind is found by that and by nothing
 * else: a category that was in the shop before them is never touched.
 */
export const FLOW_CATEGORY = 'Admin flow';

/** The identifier every static block of a flow starts with. */
export const FLOW_IDENTIFIER = 'admin-flow';

const PICTURE_FILE = /^admin-flow[a-z0-9-]*\.png$/;
const STATIC_IDENTIFIER = /^admin-flow[a-z0-9-]*$/;
const CATEGORY_NAME = /^Admin flow [A-Za-z0-9 ]+$/;

/** A category the shop was given for a flow. */
export interface MadeCategory {
    readonly id: number;
    readonly name: string;
}

/** A group of categories a flow asks the shop for: one parent and the children it lists. */
export interface CategoriesToMake {
    /** Starts with `Admin flow`, in letters, digits and spaces. */
    readonly name: string;
    /** The subcategories of the parent, in the order the catalogue gives them. */
    readonly children: readonly ChildToMake[];
}

/** One subcategory of a group a flow asks for. */
export interface ChildToMake {
    /** Starts with `Admin flow`, in letters, digits and spaces. */
    readonly name: string;
    /** Whether something can be bought in it; a category with nothing to buy is left out of a category group. */
    readonly buyable: boolean;
}

/** A category and an attribute of its products the engine can read values of. */
export interface FilterableCategory {
    readonly categoryId: number;
    readonly attribute: string;
}

/** What the shop made for a {@link CategoriesToMake}. */
export interface MadeCategories {
    readonly parent: MadeCategory;
    readonly children: readonly MadeCategory[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);

function made(value: unknown): MadeCategory {
    if (!isRecord(value) || typeof value['id'] !== 'number' || typeof value['name'] !== 'string') {
        throw new Error(`The shop answered no category: ${JSON.stringify(value)}`);
    }

    return { id: value['id'], name: value['name'] };
}

/**
 * The flows create and remove their own categories and content. Filter links use the store view's indexed products.
 */
export class MenusCatalogue {
    private readonly magentoRoot: string;

    /** @param magentoRoot The directory of the installation, which holds `app/etc` */
    constructor(magentoRoot: string) {
        this.magentoRoot = magentoRoot;
    }

    /** Makes a category under the store view's root, with something to buy in it. */
    async makeCategory(name: string): Promise<MadeCategory> {
        const group = await this.makeGroup({ name, children: [] });

        return group.parent;
    }

    /** Makes a category with the subcategories asked for, each with something to buy in it or with nothing. */
    async makeGroup(spec: CategoriesToMake): Promise<MadeCategories> {
        for (const name of [spec.name, ...spec.children.map(child => child.name)]) {
            if (!name.startsWith(FLOW_CATEGORY) || !CATEGORY_NAME.test(name)) {
                throw new Error(`A flow's category is named "${FLOW_CATEGORY} …" in letters, digits and spaces: ${name}`);
            }
        }
        const printed = await runInShop(this.magentoRoot, [
            php([
                '$store = $objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getDefaultStoreView();',
                '$root = (int) $store->getGroup()->getRootCategoryId();',
                '$factory = $objects->get(\\Magento\\Catalog\\Api\\Data\\CategoryInterfaceFactory::class);',
                '$repository = $objects->get(\\Magento\\Catalog\\Api\\CategoryRepositoryInterface::class);',
                '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
                '$figures = [];',
                '$make = function (string $name, int $parent, bool $buyable) use ($factory, $repository, $store, &$figures) {',
                '    $category = $factory->create();',
                '    $category->setName($name)->setParentId($parent)->setIsActive(true)->setIncludeInMenu(true);',
                '    $category->setCustomAttribute(\'is_anchor\', 1);',
                '    $saved = $repository->save($category);',
                '    if ($buyable) {',
                '        $figures[] = [',
                '            \'store_id\' => (int) $store->getId(),',
                '            \'category_id\' => (int) $saved->getId(),',
                '            \'listed_count\' => 4,',
                '            \'in_stock_count\' => 4,',
                '            \'branch_has_stock\' => 1,',
                '        ];',
                '    }',
                '    return [\'id\' => (int) $saved->getId(), \'name\' => $name];',
                '};',
                `$parent = $make(${JSON.stringify(spec.name)}, $root, true);`,
                '$children = [];',
                ...spec.children.map(child => `$children[] = $make(${JSON.stringify(child.name)}, $parent['id'], ${child.buyable ? 'true' : 'false'});`),
                '// The categories hold no products. The recount their saving asked for runs here, before the figures are',
                '// written, or the shop\'s cron would run it later and put them back to nothing.',
                '$objects->get(\\Hryvinskyi\\CategoryAvailability\\Api\\AvailabilityRefreshInterface::class)->refreshAll();',
                '$connection->insertOnDuplicate($connection->getTableName(\'hryvinskyi_category_availability\'), $figures);',
                'echo json_encode([\'parent\' => $parent, \'children\' => $children]);',
            ].join('\n')),
            CLEAN_CACHES,
        ].join('\n'));
        const parsed: unknown = JSON.parse(printed.trim());

        if (!isRecord(parsed) || !Array.isArray(parsed['children'])) {
            throw new Error(`The shop answered no categories: ${printed}`);
        }

        return { parent: made(parsed['parent']), children: parsed['children'].map(made) };
    }

    /** Makes an active block of the shop's static content, shown in every store view, and answers its identifier. */
    async makeStaticBlock(identifier: string, words: string): Promise<string> {
        if (!STATIC_IDENTIFIER.test(identifier) || !/^[A-Za-z0-9 ]+$/.test(words)) {
            throw new Error(`A flow's static block is named "${FLOW_IDENTIFIER} …" and holds letters, digits and spaces only.`);
        }
        await runInShop(this.magentoRoot, [
            php([
                '$block = $objects->get(\\Magento\\Cms\\Api\\Data\\BlockInterfaceFactory::class)->create();',
                `$block->setIdentifier(${JSON.stringify(identifier)})->setTitle(${JSON.stringify(identifier)})`,
                `    ->setContent(${JSON.stringify(`<p>${words}</p>`)})->setIsActive(true)->setData('stores', [0]);`,
                '$objects->get(\\Magento\\Cms\\Api\\BlockRepositoryInterface::class)->save($block);',
            ].join('\n')),
            CLEAN_CACHES,
        ].join('\n'));

        return identifier;
    }

    /**
     * Puts a picture of 300 by 200 pixels in the media folder the menu's pictures are read from, and answers the file as a
     * banner names it: below the menu folder.
     */
    async makePicture(file: string): Promise<string> {
        if (!PICTURE_FILE.test(file)) {
            throw new Error(`A flow's picture is named "${FLOW_IDENTIFIER}…" and ends in .png: ${file}`);
        }
        await runInShop(this.magentoRoot, php([
            '$folder = BP . \'/pub/media/mega_menu\';',
            'if (!is_dir($folder)) {',
            '    mkdir($folder, 0775, true);',
            '}',
            '$image = imagecreatetruecolor(300, 200);',
            'imagefill($image, 0, 0, imagecolorallocate($image, 140, 74, 43));',
            `imagepng($image, $folder . '/' . ${JSON.stringify(file)});`,
        ].join('\n')));

        return `mega_menu/${file}`;
    }

    /**
     * Finds an active category at any depth with values for an attribute the editor offers in this store view.
     */
    async findFilterable(): Promise<FilterableCategory> {
        const printed = await runInShop(this.magentoRoot, php([
            '$store = $objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getDefaultStoreView();',
            '$storeId = (int) $store->getId();',
            '$catalogue = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Reference\\CatalogueListInterface::class)->of($storeId);',
            '$attributes = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Editing\\BlockChoicesInterface::class)->filterAttributes($storeId);',
            '$values = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Editing\\FilterValuesInterface::class);',
            'foreach ($catalogue->getCategories() as $category) {',
            '    if (!$category->isActive()) {',
            '        continue;',
            '    }',
            '    foreach ($attributes as $attribute) {',
            '        $code = $attribute->getValue();',
            '        if ($values->of($storeId, $category->getId(), $code) !== []) {',
            '            echo json_encode([\'id\' => $category->getId(), \'attribute\' => $code]);',
            '            return;',
            '        }',
            '    }',
            '}',
        ].join('\n')));
        const parsed: unknown = printed.trim() === '' ? null : JSON.parse(printed.trim());

        if (!isRecord(parsed) || typeof parsed['id'] !== 'number' || typeof parsed['attribute'] !== 'string') {
            throw new Error('No category of this shop has a filterable attribute with values the engine can read: a block of filter links has nothing to print here.');
        }

        return { categoryId: parsed['id'], attribute: parsed['attribute'] };
    }

    /** The first active category of the store view that has at least so many products to buy, by its identifier. */
    async findSelling(atLeast: number): Promise<number> {
        const printed = await runInShop(this.magentoRoot, php([
            '$store = $objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getDefaultStoreView();',
            '$storeId = (int) $store->getId();',
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$selling = array_map(\'intval\', $connection->fetchCol($connection->select()',
            '    ->from($connection->getTableName(\'hryvinskyi_category_availability\'), \'category_id\')',
            `    ->where('store_id = ?', $storeId)->where('in_stock_count >= ?', ${String(Math.trunc(atLeast))})));`,
            '$catalogue = $objects->get(\\Hryvinskyi\\MegaMenuApi\\Api\\Reference\\CatalogueListInterface::class)->of($storeId);',
            'foreach ($catalogue->getCategories() as $category) {',
            '    if ($category->isActive() && in_array($category->getId(), $selling, true)) {',
            '        echo $category->getId();',
            '        return;',
            '    }',
            '}',
        ].join('\n')));
        const found = Number(printed.trim());

        if (!Number.isInteger(found) || found < 1) {
            throw new Error(`No category of this shop has ${String(atLeast)} products to buy: a block of products has nothing to print here.`);
        }

        return found;
    }

    /** Deletes every category and every static block of the flows, whoever made it, with the counts and the queue entries the engine kept for it. */
    async removeMade(): Promise<void> {
        await runInShop(this.magentoRoot, [
            php([
                '$objects->get(\\Magento\\Framework\\Registry::class)->register(\'isSecureArea\', true);',
                '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
                '$repository = $objects->get(\\Magento\\Catalog\\Api\\CategoryRepositoryInterface::class);',
                '$collection = $objects->get(\\Magento\\Catalog\\Model\\ResourceModel\\Category\\CollectionFactory::class)->create();',
                `$collection->addAttributeToFilter('name', ['like' => ${JSON.stringify(`${FLOW_CATEGORY}%`)}])->setOrder('level', 'DESC');`,
                '$ids = [];',
                'foreach ($collection as $category) {',
                '    $ids[] = (int) $category->getId();',
                '}',
                'foreach ($ids as $id) {',
                '    try {',
                '        $repository->deleteByIdentifier($id);',
                '    } catch (\\Magento\\Framework\\Exception\\NoSuchEntityException $gone) {',
                '        // A parent that went with its own parent is gone already.',
                '    }',
                '}',
                `$connection->delete($connection->getTableName('cms_block'), ['identifier LIKE ?' => ${JSON.stringify(`${FLOW_IDENTIFIER}%`)}]);`,
                '$folder = BP . \'/pub/media/mega_menu\';',
                `foreach (glob($folder . '/${FLOW_IDENTIFIER}*') ?: [] as $file) {`,
                '    unlink($file);',
                '}',
                '// The menu folder is the flows\' own when no picture of the shop stands in it: only made sizes remain.',
                'if (is_dir($folder) && glob($folder . \'/*\') === [$folder . \'/cache\']) {',
                '    exec(\'rm -rf \' . escapeshellarg($folder));',
                '}',
                'if ($ids !== []) {',
                '    $connection->delete($connection->getTableName(\'hryvinskyi_category_availability\'), [\'category_id IN (?)\' => $ids]);',
                '    $connection->delete($connection->getTableName(\'hryvinskyi_category_availability_pending\'), [\'kind = ?\' => \'category\', \'entity_id IN (?)\' => $ids]);',
                '}',
            ].join('\n')),
            CLEAN_CACHES,
        ].join('\n'));
    }
}
