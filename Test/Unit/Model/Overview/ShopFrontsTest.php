<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\ShopFronts;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Magento\Cms\Api\Data\PageInterface;
use Magento\Cms\Api\GetPageByIdentifierInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use PHPUnit\Framework\TestCase;

/**
 * The header and the home page a store view has without a menu
 */
class ShopFrontsTest extends TestCase
{
    public function testTheBarIsWhatTheThemeWouldDrawFromTheCatalogue(): void
    {
        $front = $this->front([
            $this->category(10, 0, 'Bags', true),
            $this->category(11, 10, 'Totes', true),
            $this->category(12, 10, 'Travel', false),
            $this->category(13, 10, 'Private', true, false),
            $this->category(20, 0, 'Shoes', false),
            $this->category(30, 0, 'Books', null),
        ]);

        self::assertSame([
            ['name' => 'Bags', 'children' => ['Totes', 'Travel']],
            ['name' => 'Shoes', 'children' => []],
            ['name' => 'Books', 'children' => []],
        ], $front['categories']);
        self::assertSame(2, $front['leftOut'], 'Travel and Shoes have nothing in stock.');
    }

    public function testTheHomePageIsTheOneTheStoreViewIsSetTo(): void
    {
        self::assertSame(
            ['title' => 'Autumn 2026', 'heading' => 'Bags that last', 'summary' => 'Made in small batches.'],
            $this->front([])['home']
        );
        self::assertSame(
            ['title' => '', 'heading' => '', 'summary' => ''],
            $this->front([], 'deleted')['home'],
            'A home page that is gone leaves the drawing without its texts.'
        );
    }

    public function testAShopWithoutANameIsCalledByItsStoreView(): void
    {
        self::assertSame('Linden & Co.', $this->front([])['brand']);
        self::assertSame('English', $this->front([], brand: '')['brand']);
    }

    /**
     * @param list<CatalogueCategoryInterface> $categories
     * @param string $home
     * @param string $brand
     * @return array{brand: string, home: array<string, string>, categories: list<array<string, mixed>>, leftOut: int}
     */
    private function front(array $categories, string $home = 'home|2', string $brand = 'Linden & Co.'): array
    {
        $catalogues = $this->createStub(CatalogueListInterface::class);
        $catalogues->method('of')->willReturnMap([[
            1, $this->createConfiguredStub(CatalogueInterface::class, ['getCategories' => $categories]),
        ]]);
        $config = $this->createStub(ScopeConfigInterface::class);
        $config->method('getValue')->willReturnMap([
            ['general/store_information/name', 'store', 1, $brand],
            ['web/default/cms_home_page', 'store', 1, $home],
            ['currency/options/default', 'store', 1, 'EUR'],
        ]);
        $pages = $this->createStub(GetPageByIdentifierInterface::class);
        $pages->method('execute')->willReturnCallback(function (string $identifier): PageInterface {
            return $identifier === 'home' ? $this->createConfiguredStub(PageInterface::class, [
                'getTitle' => 'Autumn 2026',
                'getContentHeading' => 'Bags that last',
                'getMetaDescription' => 'Made in small batches.',
            ]) : throw new NoSuchEntityException();
        });

        return (new ShopFronts($config, $pages, $catalogues))->of(1, 'English');
    }

    /**
     * @param int $id
     * @param int $parent
     * @param string $name
     * @param bool|null $eligible Null for a catalogue that cannot tell
     * @param bool $included
     * @return CatalogueCategoryInterface
     */
    private function category(
        int $id,
        int $parent,
        string $name,
        ?bool $eligible,
        bool $included = true
    ): CatalogueCategoryInterface {
        $common = [
            'getId' => $id, 'getLevel' => $parent === 0 ? 1 : 2, 'getParentId' => $parent, 'getName' => $name,
            'isActive' => true,
        ];

        return $eligible === null
            ? $this->createConfiguredStub(CatalogueCategoryInterface::class, $common)
            : $this->createConfiguredStub(
                CatalogueCategoryEligibilityInterface::class,
                $common + ['isIncluded' => $included, 'isTabEligible' => $eligible]
            );
    }
}
