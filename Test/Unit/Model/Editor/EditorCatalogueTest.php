<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\BarCategories;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorCatalogue;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\StorefrontWords;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldType;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CataloguePageInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\ValuesInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\BlockChoicesInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

/**
 * The catalogue a screen of the editor chooses from, in one store view: every category and CMS page of the store
 * view's catalogue, each category marked when an item of the draft's bar links to it
 *
 * The draft's bar: Bags, which leads to category 12, and Help, which leads to an address. Inside Bags a part leads
 * to category 15, which is in a panel and not in the bar.
 */
class EditorCatalogueTest extends TestCase
{
    private const MENU = 7;
    private const STORE_VIEW = 3;

    public function testEachCategoryIsMarkedWhenAnItemOfTheDraftsBarLinksToItAndThePagesCarryAsTheStoreViewHasThem(): void
    {
        self::assertSame(
            [
                'categories' => [
                    [
                        'id' => 12,
                        'parentId' => 2,
                        'level' => 1,
                        'name' => 'Taschen',
                        'ownName' => true,
                        'url' => 'https://shop.test/de/bags.html',
                        'products' => 92,
                        'active' => true,
                        'inBar' => true,
                    ],
                    [
                        'id' => 15,
                        'parentId' => 12,
                        'level' => 2,
                        'name' => 'Wallets',
                        'ownName' => false,
                        'url' => 'https://shop.test/de/bags/wallets.html',
                        'products' => 0,
                        'active' => false,
                        'inBar' => false,
                    ],
                ],
                'pages' => [
                    [
                        'identifier' => 'faq',
                        'title' => 'FAQ',
                        'url' => 'https://shop.test/de/faq',
                        'active' => true,
                    ],
                ],
                'blocks' => [['identifier' => '123', 'title' => 'Angebote']],
                'attributes' => [['code' => 'color', 'label' => 'Farbe', 'heading' => 'By Farbe']],
                'categoryLink' => 'Alle %1',
            ],
            $this->catalogue()->of(self::MENU, self::STORE_VIEW)
        );
    }

    /**
     * @return EditorCatalogue
     */
    private function catalogue(): EditorCatalogue
    {
        $bags = $this->part('item', ['k' => 'cat', 'id' => 12], [$this->part('item', ['k' => 'cat', 'id' => 15])]);
        $help = $this->part('item', ['k' => 'url', 'u' => '/help']);
        $tree = $this->createStub(TreeInterface::class);
        $tree->method('getParts')->willReturn([$bags, $help]);
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getTree')->willReturn($tree);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturnMap([[self::MENU, $draft]]);

        $link = $this->createStub(FieldDescriptionInterface::class);
        $link->method('getName')->willReturn('link');
        $link->method('getType')->willReturn(FieldType::Reference);
        $item = $this->createStub(KindDescriptionInterface::class);
        $item->method('getCode')->willReturn('item');
        $item->method('getFields')->willReturn([$link]);
        $kinds = $this->createStub(KindDescriptionsInterface::class);
        $kinds->method('parts')->willReturn([$item]);

        $storeCatalogue = $this->createStub(CatalogueInterface::class);
        $storeCatalogue->method('getCategories')->willReturn([
            $this->category(12, 2, 1, 'Taschen', true, 'https://shop.test/de/bags.html', 92, true),
            $this->category(15, 12, 2, 'Wallets', false, 'https://shop.test/de/bags/wallets.html', 0, false),
        ]);
        $faq = $this->createStub(CataloguePageInterface::class);
        $faq->method('getIdentifier')->willReturn('faq');
        $faq->method('getTitle')->willReturn('FAQ');
        $faq->method('getUrl')->willReturn('https://shop.test/de/faq');
        $faq->method('isActive')->willReturn(true);
        $storeCatalogue->method('getPages')->willReturn([$faq]);
        $catalogues = $this->createStub(CatalogueListInterface::class);
        $catalogues->method('of')->willReturnCallback(
            fn (int $storeId): CatalogueInterface => $storeId === self::STORE_VIEW
                ? $storeCatalogue
                : $this->createStub(CatalogueInterface::class)
        );

        $promo = $this->createStub(FieldChoiceInterface::class);
        $promo->method('getValue')->willReturn('123');
        $promo->method('getLabel')->willReturn('Angebote');
        $colour = $this->createStub(FieldChoiceInterface::class);
        $colour->method('getValue')->willReturn('color');
        $colour->method('getLabel')->willReturn('Farbe');
        $choices = $this->createStub(BlockChoicesInterface::class);
        $choices->method('cmsBlocks')->willReturnMap([[self::STORE_VIEW, [$promo]]]);
        $choices->method('filterAttributes')->willReturnMap([[self::STORE_VIEW, [$colour]]]);

        $words = $this->createStub(StorefrontWords::class);
        $words->method('categoryLink')->willReturnMap([[self::STORE_VIEW, 'Alle %1']]);

        return new EditorCatalogue($versions, $catalogues, new BarCategories($kinds, 'cat', 'id'), $choices, $words);
    }

    /**
     * A part of the draft and what its link leads to
     *
     * @param string $kind
     * @param array<string, string|int> $link
     * @param list<PartInterface> $children
     * @return PartInterface
     */
    private function part(string $kind, array $link, array $children = []): PartInterface
    {
        $linkValues = $this->createStub(ValuesInterface::class);
        $linkValues->method('text')->willReturnCallback(
            static fn (string $key, string $default = ''): string => is_string($link[$key] ?? null)
                ? $link[$key]
                : $default
        );
        $linkValues->method('number')->willReturnCallback(
            static fn (string $key, int $default = 0): int => is_int($link[$key] ?? null) ? $link[$key] : $default
        );
        $values = $this->createStub(ValuesInterface::class);
        $values->method('child')->willReturn($linkValues);
        $part = $this->createStub(PartInterface::class);
        $part->method('getKind')->willReturn($kind);
        $part->method('getValues')->willReturn($values);
        $part->method('getChildren')->willReturn($children);

        return $part;
    }

    /**
     * @param int $id
     * @param int $parentId
     * @param int $level
     * @param string $name
     * @param bool $ownName
     * @param string $url
     * @param int $products
     * @param bool $active
     * @return CatalogueCategoryInterface
     */
    private function category(
        int $id,
        int $parentId,
        int $level,
        string $name,
        bool $ownName,
        string $url,
        int $products,
        bool $active
    ): CatalogueCategoryInterface {
        $category = $this->createStub(CatalogueCategoryInterface::class);
        $category->method('getId')->willReturn($id);
        $category->method('getParentId')->willReturn($parentId);
        $category->method('getLevel')->willReturn($level);
        $category->method('getName')->willReturn($name);
        $category->method('hasOwnName')->willReturn($ownName);
        $category->method('getUrl')->willReturn($url);
        $category->method('getProductCount')->willReturn($products);
        $category->method('isActive')->willReturn($active);

        return $category;
    }
}
