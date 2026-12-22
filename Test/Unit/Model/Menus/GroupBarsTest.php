<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\GroupBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\BarMeasures;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VariantInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use PHPUnit\Framework\TestCase;

/**
 * The bars the customer groups of a shop are given of one menu
 */
class GroupBarsTest extends TestCase
{
    private const STORE_VIEW = 3;
    private const TRADE = 4;

    public function testEachBarAGroupIsGivenIsDescribedOnceHoweverManyGroupsShareIt(): void
    {
        $forAll = $this->createStub(WrittenMenuInterface::class);
        $forAll->method('getHead')->willReturn($this->createStub(WrittenHeadInterface::class));
        $forTrade = $this->createStub(WrittenMenuInterface::class);
        $trade = $this->createStub(VariantInterface::class);
        $storefront = $this->createStub(MenuForVisitInterface::class);
        $storefront->method('variantOf')->willReturnCallback(
            fn (WrittenHeadInterface $head, VisitInterface $visit): VariantInterface
                => $visit->getStoreId() === self::STORE_VIEW && $visit->getCustomerGroupId() === self::TRADE
                    ? $trade
                    : $this->createStub(VariantInterface::class)
        );
        $storefront->method('prepare')->willReturnCallback(
            static fn (WrittenMenuInterface $menu, VariantInterface $variant): WrittenMenuInterface
                => $variant === $trade ? $forTrade : $menu
        );
        $groups = $this->createStub(CustomerGroups::class);
        $groups->method('all')->willReturn([
            ['id' => 0, 'code' => 'Not logged in'],
            ['id' => 1, 'code' => 'General'],
            ['id' => self::TRADE, 'code' => 'Trade'],
        ]);
        $visits = $this->createStub(VisitFactoryInterface::class);
        $visits->method('forNoPage')->willReturnCallback(
            fn (int $storeId, int $groupId): VisitInterface => $this->createConfiguredStub(
                VisitInterface::class,
                ['getStoreId' => $storeId, 'getCustomerGroupId' => $groupId]
            )
        );
        $measures = $this->createStub(BarMeasures::class);
        $measures->method('of')->willReturnCallback(
            static fn (WrittenMenuInterface $menu, int $storeId): array => [
                'view' => $storeId, 'campaign' => null, 'font' => 'Sans', 'viewport' => 1024,
                'room' => $menu === $forTrade ? 500 : 900, 'gap' => 30, 'entries' => [],
            ]
        );

        $bars = (new GroupBars($groups, $visits, $storefront, $measures))->of($forAll, self::STORE_VIEW);

        self::assertSame([900, 500], array_column($bars, 'room'));
    }
}
