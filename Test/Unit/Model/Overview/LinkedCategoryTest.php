<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LinkedCategory;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Why a store view does not show a category a menu links to
 */
class LinkedCategoryTest extends TestCase
{
    /**
     * @return array<string, array{string, array{state: string, name: string, switched: string}}>
     */
    public static function categories(): array
    {
        return [
            'switched off itself' => ['12', ['state' => 'off', 'name' => 'Totes', 'switched' => '12']],
            'under one that is switched off, which hides it too' => [
                '21', ['state' => 'off', 'name' => 'Boots', 'switched' => '20'],
            ],
            'in the catalogue of another store view' => [
                '40', ['state' => 'absent', 'name' => 'Trade', 'switched' => '40'],
            ],
            'in no catalogue' => ['99', ['state' => 'gone', 'name' => '', 'switched' => '99']],
        ];
    }

    /**
     * @param string $id
     * @param array{state: string, name: string, switched: string} $expected
     */
    #[DataProvider('categories')]
    public function testTheReasonIsReadFromTheCatalogues(string $id, array $expected): void
    {
        $catalogues = $this->createStub(CatalogueListInterface::class);
        $catalogues->method('of')->willReturnMap([
            [1, $this->catalogue([
                [10, 2, 'Bags', true], [12, 10, 'Totes', false], [20, 2, 'Shoes', false], [21, 20, 'Boots', true],
            ])],
            [2, $this->catalogue([[40, 3, 'Trade', true]])],
        ]);
        $stores = $this->createStub(StoreViewListInterface::class);
        $stores->method('all')->willReturn([['id' => 1, 'name' => 'English'], ['id' => 2, 'name' => 'Trade']]);

        self::assertSame($expected, (new LinkedCategory($catalogues, $stores))->of($id, 1));
    }

    /**
     * @param list<array{int, int, string, bool}> $rows Id, id of the one above, name, whether it is on
     * @return CatalogueInterface
     */
    private function catalogue(array $rows): CatalogueInterface
    {
        return $this->createConfiguredStub(CatalogueInterface::class, ['getCategories' => array_map(
            fn (array $row): CatalogueCategoryInterface => $this->createConfiguredStub(
                CatalogueCategoryInterface::class,
                ['getId' => $row[0], 'getParentId' => $row[1], 'getName' => $row[2], 'isActive' => $row[3]]
            ),
            $rows
        )]);
    }
}
