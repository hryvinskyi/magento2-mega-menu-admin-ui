<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\KeptDraft;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftException;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\CheckedStoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Menu\MenuPlacementInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Magento\Store\Api\Data\StoreInterface;
use Magento\Store\Model\StoreManagerInterface;
use PHPUnit\Framework\TestCase;

/**
 * The draft a screen kept for the preview, as the editor's checks read it: a token that reads nothing is a draft
 * that has gone, and the store views it is read for are those its placement names, or the menu's own when it names
 * none — only those the shop still has, and the default one when there is none of them
 */
class KeptDraftTest extends TestCase
{
    private const MENU = 7;
    private const TOKEN = 'kept-on-screen';

    public function testATokenThatReadsNothingIsADraftThatHasGone(): void
    {
        $this->expectException(ExpiredDraftException::class);

        $this->keptDraft($this->draft(null), [2])->contentOf(self::MENU, 'expired');
    }

    public function testTheStoreViewsAreThoseThePlacementNamesThatTheShopStillHas(): void
    {
        $draft = $this->draft([3, 9, 1]);

        self::assertSame([3, 1], $this->keptDraft($draft, [2])->storeIdsOf(self::MENU, $draft));
    }

    public function testADraftThatNamesNoPlacementIsReadForTheStoreViewsTheMenuServes(): void
    {
        $draft = $this->draft(null);

        self::assertSame([2], $this->keptDraft($draft, [2, 9])->storeIdsOf(self::MENU, $draft));
    }

    public function testADraftInNoStoreViewIsReadForTheDefaultOne(): void
    {
        $draft = $this->draft([]);

        self::assertSame([1], $this->keptDraft($draft, [2])->storeIdsOf(self::MENU, $draft));
    }

    /**
     * The kept draft of a shop with store views 1, 2 and 3, where the menu serves these store views and the screen
     * kept this draft under the token
     *
     * @param DraftContentInterface $kept
     * @param list<int> $menuServes
     * @return KeptDraft
     */
    private function keptDraft(DraftContentInterface $kept, array $menuServes): KeptDraft
    {
        $drafts = $this->createStub(KeptDraftsInterface::class);
        $drafts->method('contentOf')->willReturnCallback(
            static fn (string $token, int $menuId): ?DraftContentInterface
                => $token === self::TOKEN && $menuId === self::MENU ? $kept : null
        );
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getStoreIds')->willReturn($menuServes);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturnCallback(
            static fn (int $menuId): MenuInterface => $menuId === self::MENU ? $menu : throw new \LogicException()
        );
        $default = $this->createStub(StoreInterface::class);
        $default->method('getId')->willReturn(1);
        $stores = $this->createStub(StoreManagerInterface::class);
        $stores->method('getDefaultStoreView')->willReturn($default);
        $stores->method('getStores')->willReturn([
            1 => $default,
            2 => $this->createStub(StoreInterface::class),
            3 => $this->createStub(StoreInterface::class),
        ]);

        return new KeptDraft($drafts, $menus, new CheckedStoreViews($stores));
    }

    /**
     * A kept draft placed in these store views, or naming no placement
     *
     * @param list<int>|null $storeIds
     * @return DraftContentInterface
     */
    private function draft(?array $storeIds): DraftContentInterface
    {
        $placement = null;
        if ($storeIds !== null) {
            $placement = $this->createStub(MenuPlacementInterface::class);
            $placement->method('getStoreIds')->willReturn($storeIds);
        }
        $draft = $this->createStub(DraftContentInterface::class);
        $draft->method('getPlacement')->willReturn($placement);

        return $draft;
    }
}
