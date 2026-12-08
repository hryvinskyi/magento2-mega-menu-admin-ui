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
use Magento\Catalog\Api\CategoryRepositoryInterface;
use Magento\Catalog\Model\Category;
use Magento\Catalog\Model\ResourceModel\Category as CategoryResource;
use Magento\Catalog\Test\Fixture\Category as CategoryFixture;
use Magento\Cms\Test\Fixture\Page as PageFixture;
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
 * The search the editor's drawer asks, through its address: the things of the shop a menu may link to, each said to
 * be of a kind and carrying the reference that would link to it
 *
 * The endpoint reads the words, the store view and the page from its body and nothing else — how many a page holds
 * is the server's, so no request can ask for the whole catalogue — and it answers for the store view the body names,
 * since a category's name is that store view's. Seeing the module is enough to search it; the parent class adds the
 * access tests, so an admin without that permission is refused.
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class EditorSearchTest extends AbstractBackendController
{
    use AsksAsTheMenusPage;

    private const SEARCH = 'backend/hryvinskyi_mega_menu/editor/search';
    private const DEFAULT_STORE_VIEW = 1;
    private const WORDS = 'mmadded';
    private const FIRST_PAGE = 1;

    /**
     * @var string
     */
    protected $resource = 'Hryvinskyi_MegaMenu::view';

    /**
     * @var string
     */
    protected $uri = self::SEARCH;

    /**
     * @var string
     */
    protected $httpMethod = HttpRequest::METHOD_POST;

    #[
        DataFixture(CategoryFixture::class, ['name' => 'Mmadded bags'], as: 'bags'),
        DataFixture(PageFixture::class, ['identifier' => 'mmadded-help', 'title' => 'Mmadded help']),
    ]
    public function testTheSearchAnswersTheCategoriesAndThePagesOfTheShopWithWhatWouldLinkToThem(): void
    {
        $menu = $this->menu();

        $answer = $this->search($menu->getId(), self::DEFAULT_STORE_VIEW, self::FIRST_PAGE);
        $beyond = $this->search($menu->getId(), self::DEFAULT_STORE_VIEW, self::FIRST_PAGE + 1);

        self::assertSame(
            [
                ['cat', ['k' => 'cat', 'id' => $this->id('bags')], 'Mmadded bags'],
                ['cms', ['k' => 'cms', 'id' => 'mmadded-help'], 'Mmadded help'],
            ],
            $this->found($answer),
            (string) json_encode($answer)
        );
        self::assertSame(
            [false, [], false],
            [$this->at($answer, 'more'), $this->found($beyond), $this->at($beyond, 'more')],
            'the matches of a page beyond the last one'
        );
        self::assertIsString($this->at($answer, 'matches', 0, 'label'));
    }

    #[
        DataFixtureBeforeTransaction(StoreFixture::class, as: 'second'),
        DataFixture(CategoryFixture::class, ['name' => 'Mmadded bags'], as: 'bags'),
    ]
    public function testACategoryIsAnsweredUnderTheNameTheStoreViewTheBodyNamesGivesIt(): void
    {
        $menu = $this->menu();
        $second = $this->id('second');
        $this->renameInStoreView($this->id('bags'), $second, 'Mmadded Taschen');

        $here = $this->search($menu->getId(), self::DEFAULT_STORE_VIEW, self::FIRST_PAGE);
        $there = $this->search($menu->getId(), $second, self::FIRST_PAGE);

        self::assertSame(
            [
                [['cat', ['k' => 'cat', 'id' => $this->id('bags')], 'Mmadded bags']],
                [['cat', ['k' => 'cat', 'id' => $this->id('bags')], 'Mmadded Taschen']],
            ],
            [$this->found($here), $this->found($there)]
        );
    }

    /**
     * Ask the search as the drawer does
     *
     * @param int $menuId
     * @param int $storeId
     * @param int $page
     * @return array<mixed>
     */
    private function search(int $menuId, int $storeId, int $page): array
    {
        return $this->post(self::SEARCH . '/id/' . $menuId, [
            'words' => self::WORDS,
            'storeId' => $storeId,
            'page' => $page,
        ]);
    }

    /**
     * The kind, the reference and the name of each match an answer carries
     *
     * @param array<mixed> $answer
     * @return list<array{mixed, mixed, mixed}>
     */
    private function found(array $answer): array
    {
        $matches = $this->at($answer, 'matches');
        self::assertIsArray($matches, (string) json_encode($answer));

        return array_map(
            fn (mixed $match): array => [
                $this->at($match, 'kind'),
                $this->at($match, 'reference'),
                $this->at($match, 'name'),
            ],
            array_values($matches)
        );
    }

    /**
     * A menu in the header of the default store view
     *
     * @return MenuInterface
     */
    private function menu(): MenuInterface
    {
        return ShopMenus::create('Main menu', MenuInterface::PLACE_HEADER, [self::DEFAULT_STORE_VIEW]);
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
