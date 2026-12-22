<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\WaitingIdeas;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use PHPUnit\Framework\TestCase;

/**
 * The suggestions of every store view a menu serves, counted by where they come from and what they are about
 */
class WaitingIdeasTest extends TestCase
{
    public function testSuggestionsAreCountedAcrossTheStoreViewsAndTheAnswerStartsAtTheFirstWithSome(): void
    {
        $waiting = $this->ideas([
            1 => [],
            2 => [
                $this->item('title', true, 'about', 'Über uns und mehr', 'Über uns'),
                $this->item('move', false, 'news'),
            ],
            3 => [
                $this->item('translation', true, 'bags'), $this->item('translation', true, 'belts'),
                $this->item('regroup', true, 'list', '', '', 'Bags'), $this->item('add', false, 'column'),
            ],
        ]);

        self::assertSame([
            'own' => 2, 'drafted' => 4, 'store' => 2,
            'kinds' => [
                ['action' => 'title', 'count' => 1, 'view' => 'Deutsch', 'name' => null],
                ['action' => 'translation', 'count' => 2, 'view' => 'Polski', 'name' => null],
                ['action' => 'regroup', 'count' => 1, 'view' => null, 'name' => 'Bags'],
            ],
        ], $waiting['ideas']);
    }

    public function testOnlyAMoveOrAShorterTitleCanMakeABarNarrower(): void
    {
        $waiting = $this->ideas([3 => [
            $this->item('move', false, 'news', 'Journal', 'About'),
            $this->item('title', true, 'about', 'About the company', 'About'),
            $this->item('translation', true, 'bags', 'Bags', 'Torby'),
            $this->item('add', false, 'column', '', 'Straps'),
        ]]);

        self::assertSame([
            ['view' => 3, 'kind' => 'move', 'part' => 'news', 'current' => 'Journal', 'proposed' => 'About'],
            [
                'view' => 3, 'kind' => 'title', 'part' => 'about', 'current' => 'About the company',
                'proposed' => 'About',
            ],
        ], $waiting['fixes']);
    }

    public function testWithNothingWaitingThereIsNothingToAnswer(): void
    {
        self::assertSame(['ideas' => null, 'fixes' => []], $this->ideas([1 => []]));
    }

    /**
     * @param array<int, list<array<string, mixed>>> $items Store view → what waits there
     * @return array{ideas: array<string, mixed>|null, fixes: list<array<string, mixed>>}
     */
    private function ideas(array $items): array
    {
        $suggestions = $this->createStub(SuggestionsInterface::class);
        $suggestions->method('storeIdsOf')->willReturn(array_keys($items));
        $suggestions->method('review')->willReturnCallback(
            static fn (int $menuId, int $storeId): array => ['items' => $items[$storeId]]
        );
        $stores = $this->createStub(StoreViews::class);
        $stores->method('all')->willReturn([
            2 => ['id' => 2, 'name' => 'Deutsch', 'theme' => null],
            3 => ['id' => 3, 'name' => 'Polski', 'theme' => null],
        ]);

        return (new WaitingIdeas($suggestions, $stores))->of(7);
    }

    /**
     * @param string $action
     * @param bool $ai
     * @param string $target
     * @param string $current
     * @param string $proposed
     * @param string $location
     * @return array<string, mixed>
     */
    private function item(
        string $action,
        bool $ai,
        string $target,
        string $current = '',
        string $proposed = '',
        string $location = ''
    ): array {
        return [
            'action' => $action, 'ai' => $ai, 'target' => $target, 'current' => $current, 'proposed' => $proposed,
            'location' => $location,
        ];
    }
}
