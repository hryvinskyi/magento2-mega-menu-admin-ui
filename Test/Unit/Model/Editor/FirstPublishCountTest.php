<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\FirstPublishCount;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StarterCatalogue;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use PHPUnit\Framework\TestCase;

/**
 * How many categories a first publish puts in the bar
 */
class FirstPublishCountTest extends TestCase
{
    public function testAMenuNeverPublishedIsToldTheTopCategoriesOfItsStoreView(): void
    {
        $category = $this->createConfiguredStub(
            CatalogueCategoryEligibilityInterface::class,
            ['getLevel' => 1, 'isActive' => true, 'isIncluded' => true, 'isTabEligible' => true]
        );
        $catalogues = $this->createStub(CatalogueListInterface::class);
        $catalogues->method('of')->willReturnMap([
            [4, $this->createConfiguredStub(CatalogueInterface::class, ['getCategories' => [$category, $category]])],
        ]);

        self::assertSame(2, (new FirstPublishCount(new StarterCatalogue($catalogues)))->of(4, false));
    }

    public function testAMenuThatIsLiveReadsNoCatalogueForIt(): void
    {
        $catalogues = $this->createMock(CatalogueListInterface::class);
        $catalogues->expects(self::never())->method('of');

        self::assertNull((new FirstPublishCount(new StarterCatalogue($catalogues)))->of(4, true));
    }
}
