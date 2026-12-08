<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\AsksAsTheMenusPage;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Catalog\Test\Fixture\Category as CategoryFixture;
use Magento\Framework\App\Request\Http as HttpRequest;
use Magento\Framework\Model\AbstractModel;
use Magento\Store\Test\Fixture\Store as StoreFixture;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DataFixture;
use Magento\TestFramework\Fixture\DataFixtureBeforeTransaction;
use Magento\TestFramework\Fixture\DataFixtureStorageManager;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\TestCase\AbstractBackendController;

/**
 * The category group of a menu's draft as the editor's screen of it reads it, over the real catalogue: its
 * subcategories under the names of the store view asked about, each printed one or left out with the rule that
 * leaves it out, and the links the group becomes when it is turned into links of its own
 *
 * The names and the "Include in Menu" of a category are a store view's own, which is what makes this a question for
 * the real catalogue: the same group read for two store views reads differently. The conversion answers references
 * rather than the names it read, so a menu serving both store views keeps both their names.
 */
#[
    AppArea('adminhtml'),
    AppIsolation(true),
    DbIsolation(true),
    DataFixtureBeforeTransaction(StoreFixture::class, as: 'second'),
    DataFixture(CategoryFixture::class, ['name' => 'Mmgroup bags'], as: 'bags'),
    DataFixture(
        CategoryFixture::class,
        ['parent_id' => '$bags.id$', 'name' => 'Mmgroup totes'],
        as: 'totes'
    ),
    DataFixture(
        CategoryFixture::class,
        ['parent_id' => '$bags.id$', 'name' => 'Mmgroup clogs', 'include_in_menu' => false],
        as: 'clogs'
    ),
]
class EditorGroupTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const GROUP_VIEW = 'backend/hryvinskyi_mega_menu/editor/group';
    private const GROUP_LINKS = 'backend/hryvinskyi_mega_menu/editor/groupLinks';
    private const DEFAULT_STORE_VIEW = 1;
    private const GROUP = 'g_bags';

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::GROUP_VIEW;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    public function testTheSubcategoriesAreAnsweredUnderTheNamesOfTheStoreViewAskedAboutWithWhatLeavesOneOut(): void
    {
        $menu = $this->menuWithAGroupInAColumn();
        $second = $this->id('second');
        $this->renameInStoreView($this->id('totes'), $second, 'Mmgroup Taschen');

        $here = $this->entries($menu->getId(), self::DEFAULT_STORE_VIEW);
        $there = $this->entries($menu->getId(), $second);

        self::assertSame(
            [
                [
                    [$this->id('totes'), 'Mmgroup totes', ''],
                    [$this->id('clogs'), 'Mmgroup clogs', 'notInMenus'],
                ],
                [
                    [$this->id('totes'), 'Mmgroup Taschen', ''],
                    [$this->id('clogs'), 'Mmgroup clogs', 'notInMenus'],
                ],
            ],
            [$here, $there]
        );
    }

    public function testTurningTheGroupIntoLinksAnswersALinkPerPrintedSubcategoryHoldingItsCategory(): void
    {
        $menu = $this->menuWithAGroupInAColumn();

        $answer = $this->post(self::GROUP_LINKS . '/id/' . $menu->getId(), [
            'partId' => self::GROUP,
            'storeId' => self::DEFAULT_STORE_VIEW,
        ]);

        self::assertSame(
            ['links', [['link', ['link' => ['k' => 'cat', 'id' => $this->id('totes')]]]]],
            [
                $this->at($answer, 'part', 'k'),
                array_map(
                    fn (mixed $link): array => [$this->at($link, 'k'), $this->at($link, 'values')],
                    (array) $this->at($answer, 'part', 'kids')
                ),
            ],
            (string) json_encode($answer)
        );
    }

    /**
     * What the group's view answers for a store view: each subcategory's category, title and what leaves it out
     *
     * @param int $menuId
     * @param int $storeId
     * @return list<array{mixed, mixed, mixed}>
     */
    private function entries(int $menuId, int $storeId): array
    {
        $answer = $this->post(self::GROUP_VIEW . '/id/' . $menuId, [
            'partId' => self::GROUP,
            'storeId' => $storeId,
        ]);
        $entries = $this->at($answer, 'entries');
        self::assertIsArray($entries, (string) json_encode($answer));

        return array_map(
            fn (mixed $entry): array => [
                $this->at($entry, 'category'),
                $this->at($entry, 'title'),
                $this->at($entry, 'leftOut'),
            ],
            array_values($entries)
        );
    }

    /**
     * A menu of both store views whose draft holds a category group over Bags inside a column of a panel
     *
     * @return MenuInterface
     */
    private function menuWithAGroupInAColumn(): MenuInterface
    {
        $menu = ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [
            self::DEFAULT_STORE_VIEW,
            $this->id('second'),
        ]);
        $parser = Bootstrap::getObjectManager()->get(TreeParserInterface::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        $editing = Bootstrap::getObjectManager()->get(VersionEditingInterface::class);
        self::assertInstanceOf(VersionEditingInterface::class, $editing);
        $editing->saveDraft(
            $menu->getId(),
            $parser->parse((string) json_encode([
                'v' => 1,
                'kids' => [[
                    'id' => 'i_bar',
                    'k' => 'item',
                    'link' => ['k' => 'none'],
                    'sub' => 'mega',
                    'kids' => [[
                        'id' => 'c1',
                        'k' => 'col',
                        'w' => 12,
                        'kids' => [[
                            'id' => self::GROUP,
                            'k' => 'cats',
                            'root' => ['k' => 'cat', 'id' => $this->id('bags')],
                        ]],
                    ]],
                ]],
            ], JSON_THROW_ON_ERROR)),
            ShopMenus::ACTOR
        );

        return $menu;
    }

    /**
     * Give a category another name in one store view
     *
     * @param int $categoryId
     * @param int $storeId
     * @param string $name
     * @return void
     */
    private function renameInStoreView(int $categoryId, int $storeId, string $name): void
    {
        $repository = Bootstrap::getObjectManager()->get(CategoryRepositoryInterface::class);
        self::assertInstanceOf(CategoryRepositoryInterface::class, $repository);
        $category = $repository->get($categoryId, $storeId);
        self::assertInstanceOf(Category::class, $category);
        $category->setStoreId($storeId);
        $category->setName($name);
        $resource = Bootstrap::getObjectManager()->get(CategoryResource::class);
        self::assertInstanceOf(CategoryResource::class, $resource);
        $resource->save($category);
    }

    /**
     * The id of a fixture's row
     *
     * @param string $fixture
     * @return int
     */
    private function id(string $fixture): int
    {
        $object = DataFixtureStorageManager::getStorage()->get($fixture);
        self::assertInstanceOf(AbstractModel::class, $object);
        $id = $object->getId();
        self::assertIsNumeric($id);

        return (int) $id;
    }
}
