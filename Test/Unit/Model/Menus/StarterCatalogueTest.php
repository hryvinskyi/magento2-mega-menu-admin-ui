<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StarterCatalogue;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use PHPUnit\Framework\TestCase;

class StarterCatalogueTest extends TestCase
{
    public function testVisibleRootsAreCountedForEachStoreApartFromThoseWithNothingToBuy(): void
    {
        $catalogues = $this->createStub(CatalogueListInterface::class);
        $english = $this->createStub(CatalogueInterface::class);
        $english->method('getCategories')->willReturn([
            $this->category(1, true, true),
            $this->category(2, true, true),
            $this->category(1, false, true),
            $this->category(1, true, false),
            $this->category(1, false, false),
            $this->category(1, true, false, false),
        ]);
        $empty = $this->createStub(CatalogueInterface::class);
        $empty->method('getCategories')->willReturn([]);
        $catalogues->method('of')->willReturnMap([[3, $english], [6, $empty]]);

        self::assertSame(
            [['id' => 3, 'count' => 1, 'leftOut' => 1], ['id' => 6, 'count' => 0, 'leftOut' => 0]],
            (new StarterCatalogue($catalogues))->counts([3, 6])
        );
    }

    private function category(
        int $level,
        bool $included,
        bool $eligible,
        bool $active = true
    ): CatalogueCategoryEligibilityInterface {
        $category = $this->createStub(CatalogueCategoryEligibilityInterface::class);
        $category->method('getLevel')->willReturn($level);
        $category->method('isIncluded')->willReturn($included);
        $category->method('isTabEligible')->willReturn($eligible);
        $category->method('isActive')->willReturn($active);
        return $category;
    }
}
