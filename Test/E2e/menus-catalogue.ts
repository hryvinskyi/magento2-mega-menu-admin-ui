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
 * The shop's catalogue as the editor's flows use it: the categories they make to search, add and list, and the counts
 * the engine reads to tell a category with something to buy from one without. The flows make what they need and give it
 * back, so none of them depends on what the shop's catalogue happens to hold.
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
                '$make = function (string $name, int $parent, bool $buyable) use ($factory, $repository, $connection, $store) {',
                '    $category = $factory->create();',
                '    $category->setName($name)->setParentId($parent)->setIsActive(true)->setIncludeInMenu(true);',
                '    $category->setCustomAttribute(\'is_anchor\', 1);',
                '    $saved = $repository->save($category);',
                '    if ($buyable) {',
                '        $connection->insertOnDuplicate($connection->getTableName(\'hryvinskyi_category_availability\'), [[',
                '            \'store_id\' => (int) $store->getId(),',
                '            \'category_id\' => (int) $saved->getId(),',
                '            \'listed_count\' => 4,',
                '            \'in_stock_count\' => 4,',
                '            \'branch_has_stock\' => 1,',
                '        ]]);',
                '    }',
                '    return [\'id\' => (int) $saved->getId(), \'name\' => $name];',
                '};',
                `$parent = $make(${JSON.stringify(spec.name)}, $root, true);`,
                '$children = [];',
                ...spec.children.map(child => `$children[] = $make(${JSON.stringify(child.name)}, $parent['id'], ${child.buyable ? 'true' : 'false'});`),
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
     * Finds a category of the catalogue and an attribute of its products that the engine reads values of together, so a
     * block of filter links over them has links to print. The filter's values come from the catalogue's indexes, which a
     * flow cannot make in a moment: what the shop already holds is read, and a shop that holds none is refused by name.
     */
    async findFilterable(): Promise<FilterableCategory> {
        const printed = await runInShop(this.magentoRoot, php([
            '$store = $objects->get(\\Magento\\Store\\Model\\StoreManagerInterface::class)->getDefaultStoreView();',
            '$reader = $objects->get(\\Hryvinskyi\\MegaMenu\\Model\\Catalogue\\AttributeValuesReaderInterface::class);',
            '$hidden = $objects->get(\\Hryvinskyi\\MegaMenu\\Model\\Catalogue\\StockDisplayInterface::class)->hidesOutOfStock();',
            '$connection = $objects->get(\\Magento\\Framework\\App\\ResourceConnection::class)->getConnection();',
            '$codes = $connection->fetchCol(',
            '    \'SELECT a.attribute_code FROM \' . $connection->getTableName(\'eav_attribute\') . \' a JOIN \'',
            '    . $connection->getTableName(\'catalog_eav_attribute\') . \' c ON c.attribute_id = a.attribute_id \'',
            '    . \'WHERE c.is_filterable > 0 AND a.entity_type_id = 4 AND a.frontend_input IN (\\\'select\\\', \\\'multiselect\\\') ORDER BY a.attribute_code\'',
            ');',
            '$collection = $objects->get(\\Magento\\Catalog\\Model\\ResourceModel\\Category\\CollectionFactory::class)->create();',
            '$collection->addAttributeToFilter(\'level\', 2)->addAttributeToFilter(\'is_active\', 1)->addAttributeToSelect(\'name\');',
            'foreach ($collection as $category) {',
            '    foreach ($codes as $code) {',
            '        if ($reader->valuesIn((int) $store->getId(), (int) $category->getId(), (string) $code, $hidden) !== []) {',
            '            echo json_encode([\'id\' => (int) $category->getId(), \'attribute\' => (string) $code]);',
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
