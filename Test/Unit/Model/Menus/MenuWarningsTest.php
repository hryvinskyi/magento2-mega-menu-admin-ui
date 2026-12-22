<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Menus;

use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\CheckedStoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuWarnings;
use Hryvinskyi\MegaMenuApi\Api\Check\CheckSubjectFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuCheckInterface;
use Hryvinskyi\MegaMenuApi\Api\Check\MenuChecksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingTone;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * What of a menu's saved draft needs a look, as its row on the Menus page counts it
 */
class MenuWarningsTest extends TestCase
{
    private const MENU = 7;
    private const DEFAULT_STORE_VIEW = 1;

    public function testEveryFindingThatNeedsALookCountsAndFailedLinksAreToldApart(): void
    {
        $findings = new CheckFixture();
        $engine = $this->createStub(MenuChecksInterface::class);
        $engine->method('run')->willReturn([
            $findings->create('outside_address', FindingTone::Error),
            $findings->create('outside_address', FindingTone::Warn),
            $findings->create('switched_off', FindingTone::Ok),
        ]);
        $own = $this->createStub(MenuCheckInterface::class);
        $own->method('findings')->willReturn([$findings->create('accent', FindingTone::Error)]);

        $warnings = $this->warnings($engine, [$own])->of($this->draft([2]), []);

        self::assertSame(['count' => 3, 'links' => 1], $warnings);
    }

    /**
     * @return array<string, array{list<int>|null, list<int>, list<int>}>
     */
    public static function placements(): array
    {
        return [
            'those the draft names that the shop still has' => [[2, 99], [1], [2]],
            'those the menu serves, when the draft names none' => [null, [2], [2]],
            'the default one, when the menu is in no store view' => [[], [], [self::DEFAULT_STORE_VIEW]],
        ];
    }

    /**
     * @param list<int>|null $drafted
     * @param list<int> $served
     * @param list<int> $checked
     * @return void
     */
    #[DataProvider('placements')]
    public function testTheDraftIsCheckedForTheStoreViewsTheEditorChecksItFor(
        ?array $drafted,
        array $served,
        array $checked
    ): void {
        $seen = [];
        $engine = $this->createStub(MenuChecksInterface::class);
        $engine->method('run')->willReturnCallback(static function (CheckSubjectInterface $subject) use (&$seen): array {
            $seen = $subject->getStoreIds();

            return [];
        });

        $this->warnings($engine)->of($this->draft($drafted), $served);

        self::assertSame($checked, $seen);
    }

    /**
     * @param MenuChecksInterface $engine
     * @param list<MenuCheckInterface> $own
     * @return MenuWarnings
     */
    private function warnings(MenuChecksInterface $engine, array $own = []): MenuWarnings
    {
        $contents = $this->createStub(DraftContentFactoryInterface::class);
        $contents->method('create')->willReturn($this->createStub(DraftContentInterface::class));
        $subjects = $this->createStub(CheckSubjectFactoryInterface::class);
        $subjects->method('create')->willReturnCallback(
            static fn (int $menuId, DraftContentInterface $content, array $storeIds): CheckSubjectInterface
                => CheckFixture::subject([], array_values(array_filter($storeIds, is_int(...))))
        );

        return new MenuWarnings($contents, new CheckedStoreViews($this->shop()), $subjects, $engine, $own);
    }

    /**
     * @param list<int>|null $storeIds
     * @return VersionInterface
     */
    private function draft(?array $storeIds): VersionInterface
    {
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getMenuId')->willReturn(self::MENU);
        $draft->method('getTree')->willReturn($this->createStub(TreeInterface::class));
        $draft->method('getDesign')->willReturn($this->createStub(MenuDesignInterface::class));
        $placement = null;
        if ($storeIds !== null) {
            $placement = $this->createStub(MenuPlacementInterface::class);
            $placement->method('getStoreIds')->willReturn($storeIds);
        }
        $draft->method('getPlacement')->willReturn($placement);

        return $draft;
    }

    /**
     * A shop with the store views 1 and 2, the first the default one
     *
     * @return StoreManagerInterface
     */
    private function shop(): StoreManagerInterface
    {
        $default = $this->createStub(StoreInterface::class);
        $default->method('getId')->willReturn(self::DEFAULT_STORE_VIEW);
        $stores = $this->createStub(StoreManagerInterface::class);
        $stores->method('getStores')->willReturn([1 => $default, 2 => $this->createStub(StoreInterface::class)]);
        $stores->method('getDefaultStoreView')->willReturn($default);

        return $stores;
    }
}
