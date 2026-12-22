<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Suggestions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SuggestionsTabCount;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\OpenedReview;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class OpenedReviewTest extends TestCase
{
    private const VIEWS = [7 => [3, 2], 8 => [], 9 => [2, 4]];

    /** @return iterable<string,array{array<int,array<int,int>>,int|null,int|null,array{menu:int|null,store:int|null}}> */
    public static function addresses(): iterable
    {
        yield 'the first menu and view that have something waiting' => [
            [9 => [4 => 5]], null, null, ['menu' => 9, 'store' => 4],
        ];
        yield 'the first of both when nothing waits' => [[], null, null, ['menu' => 7, 'store' => 3]];
        yield 'a named menu, at its view that has something' => [
            [7 => [2 => 1], 9 => [2 => 6]], 7, null, ['menu' => 7, 'store' => 2],
        ];
        yield 'a named view, though another one has something' => [[7 => [3 => 4]], 7, 2, ['menu' => 7, 'store' => 2]];
        yield 'a view the menu is not shown in' => [[], 7, 1, ['menu' => 7, 'store' => 3]];
        yield 'a menu that no view shows' => [[], 8, 1, ['menu' => 8, 'store' => null]];
        yield 'a menu that is gone, never another in its place' => [
            [9 => [4 => 5]], 12, null, ['menu' => null, 'store' => null],
        ];
    }

    /**
     * @param array<int,array<int,int>> $waiting
     * @param array{menu:int|null,store:int|null} $expected
     */
    #[DataProvider('addresses')]
    public function testThePageOpensWhereAnAnswerIsAwaitedUnlessTheAddressSaysOtherwise(
        array $waiting,
        ?int $menu,
        ?int $store,
        array $expected
    ): void {
        self::assertSame($expected, $this->opened($waiting)->of($menu, $store));
    }

    public function testTheTabCountsWhatWaitsWhereThePageOpensAndNothingElse(): void
    {
        self::assertSame([3, 0], [
            (new SuggestionsTabCount($this->opened([9 => [2 => 3, 4 => 5]])))->count(),
            (new SuggestionsTabCount($this->opened([])))->count(),
        ]);
    }

    /** @param array<int,array<int,int>> $counts */
    private function opened(array $counts): OpenedReview
    {
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('getList')->willReturn(array_map(function (int $id): MenuInterface {
            $menu = $this->createStub(MenuInterface::class);
            $menu->method('getId')->willReturn($id);

            return $menu;
        }, array_keys(self::VIEWS)));
        $suggestions = $this->createStub(SuggestionsInterface::class);
        $suggestions->method('storeIdsOf')->willReturnCallback(static fn (int $id): array => self::VIEWS[$id] ?? []);
        $waiting = $this->createStub(WaitingSuggestionsInterface::class);
        $waiting->method('byStoreView')->willReturn($counts);

        return new OpenedReview($menus, $suggestions, $waiting);
    }
}
