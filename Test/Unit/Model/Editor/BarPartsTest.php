<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\BarParts;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VariantInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Visit\VisitInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenHeadInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use PHPUnit\Framework\TestCase;

/**
 * Who is in the bar of a store view is the storefront's own answer for each customer group: a top of the draft the
 * storefront does not show is left out, because its own display rule hides it from the group, or because the
 * storefront has nothing to show for it
 */
class BarPartsTest extends TestCase
{
    private const STORE_VIEW = 3;
    private const GUESTS = 0;
    private const TRADE = 4;

    /**
     * Customer group → the parts whose display rules hide them from it
     *
     * @var array<int, list<string>>
     */
    private array $hiddenFrom = [];

    public function testATopItsRuleHidesIsLeftOutOfTheBarOfTheGroupItIsHiddenFromAlone(): void
    {
        $this->hiddenFrom = [self::TRADE => ['sale']];

        self::assertSame(
            [
                ['group' => self::GUESTS, 'leftOut' => []],
                ['group' => self::TRADE, 'leftOut' => [['part' => 'sale', 'reason' => 'rule']]],
            ],
            $this->barParts()->of($this->tree(['bags', 'sale', 'journal']), $this->written(['bags', 'sale', 'journal']))
        );
    }

    public function testATopTheStorefrontHasNothingToShowForIsLeftOutOfEveryGroupsBar(): void
    {
        self::assertSame(
            [
                ['group' => self::GUESTS, 'leftOut' => [['part' => 'gear', 'reason' => 'nothing_to_show']]],
                ['group' => self::TRADE, 'leftOut' => [['part' => 'gear', 'reason' => 'nothing_to_show']]],
            ],
            $this->barParts()->of($this->tree(['bags', 'gear', 'journal']), $this->written(['bags', 'journal']))
        );
    }

    /**
     * Guests and one group of customers who sign in; the storefront shows a group every written top whose rule
     * does not hide it from the group
     *
     * @return BarParts
     */
    private function barParts(): BarParts
    {
        $guests = $this->createStub(GroupInterface::class);
        $guests->method('getId')->willReturn(self::GUESTS);
        $guests->method('getCode')->willReturn('NOT LOGGED IN');
        $trade = $this->createStub(GroupInterface::class);
        $trade->method('getId')->willReturn(self::TRADE);
        $trade->method('getCode')->willReturn('Trade');
        $groups = $this->createStub(GroupManagementInterface::class);
        $groups->method('getNotLoggedInGroup')->willReturn($guests);
        $groups->method('getLoggedInGroups')->willReturn([$trade]);

        $visits = $this->createStub(VisitFactoryInterface::class);
        $visits->method('forNoPage')->willReturnCallback($this->visit(...));

        $hiddenFrom = $this->hiddenFrom;
        $storefront = $this->createStub(MenuForVisitInterface::class);
        $storefront->method('variantOf')->willReturnCallback(
            function (WrittenHeadInterface $head, VisitInterface $visit) use ($hiddenFrom): VariantInterface {
                self::assertSame(self::STORE_VIEW, $visit->getStoreId());
                $hidden = $hiddenFrom[$visit->getCustomerGroupId()] ?? [];
                $variant = $this->createStub(VariantInterface::class);
                $variant->method('hides')->willReturnCallback(
                    static fn (string $partId): bool => in_array($partId, $hidden, true)
                );

                return $variant;
            }
        );
        $storefront->method('prepare')->willReturnCallback(
            function (WrittenMenuInterface $menu, VariantInterface $variant): WrittenMenuInterface {
                $shown = array_filter(
                    $menu->getEntries(),
                    static fn (WrittenEntryInterface $entry): bool => !$variant->hides($entry->getPartId())
                );

                return $this->written(array_map(
                    static fn (WrittenEntryInterface $entry): string => $entry->getPartId(),
                    array_values($shown)
                ));
            }
        );

        return new BarParts(new CustomerGroups($groups), $visits, $storefront);
    }

    /**
     * @param int $storeId
     * @param int $customerGroupId
     * @return VisitInterface
     */
    private function visit(int $storeId, int $customerGroupId): VisitInterface
    {
        $visit = $this->createStub(VisitInterface::class);
        $visit->method('getStoreId')->willReturn($storeId);
        $visit->method('getCustomerGroupId')->willReturn($customerGroupId);

        return $visit;
    }

    /**
     * A draft's tree of these tops, in this order
     *
     * @param list<string> $tops
     * @return TreeInterface
     */
    private function tree(array $tops): TreeInterface
    {
        $tree = $this->createStub(TreeInterface::class);
        $tree->method('getParts')->willReturn(array_map(function (string $id): PartInterface {
            $part = $this->createStub(PartInterface::class);
            $part->method('getId')->willReturn($id);

            return $part;
        }, $tops));

        return $tree;
    }

    /**
     * The draft written for the store view, with these entries in its bar
     *
     * @param list<string> $entries
     * @return WrittenMenuInterface
     */
    private function written(array $entries): WrittenMenuInterface
    {
        $head = $this->createStub(WrittenHeadInterface::class);
        $head->method('getStoreId')->willReturn(self::STORE_VIEW);
        $menu = $this->createStub(WrittenMenuInterface::class);
        $menu->method('getHead')->willReturn($head);
        $menu->method('getEntries')->willReturn(array_map(function (string $id): WrittenEntryInterface {
            $entry = $this->createStub(WrittenEntryInterface::class);
            $entry->method('getPartId')->willReturn($id);

            return $entry;
        }, $entries));

        return $menu;
    }
}
