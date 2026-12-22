<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Clicks\NumberIdeas;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\WaitingSuggestionsInterface;
use PHPUnit\Framework\TestCase;

class NumberIdeasTest extends TestCase
{
    public function testTheFirstStoreViewWithASuggestionFromTheNumbersSaysThemAll(): void
    {
        self::assertSame([
            'store' => 3,
            'items' => [
                ['part' => '', 'into' => '', 'title' => 'Add “Straps”', 'text' => '184 searches.'],
                ['part' => 'news', 'into' => 'About', 'title' => 'Move “Journal”', 'text' => '202 clicks.'],
            ],
        ], $this->ideas([
            2 => [$this->item(true, 'title', 'Shorten it', 'Too long.')],
            3 => [
                $this->item(false, 'add', 'Add “Straps”', '184 searches.'),
                $this->item(true, 'regroup', 'Group them', 'By season.'),
                $this->item(false, 'move', 'Move “Journal”', '202 clicks.'),
            ],
            1 => [$this->item(false, 'add', 'Add “Belts”', '90 searches.')],
        ]));
    }

    public function testWithoutASuggestionFromTheNumbersThereIsNothingToSay(): void
    {
        self::assertNull($this->ideas([1 => [], 2 => [$this->item(true, 'title', 'Shorten it', 'Too long.')]]));
    }

    /**
     * @param array<int, list<array<string, mixed>>> $waiting Store view => what waits there, in the order asked
     * @return array{store: int, items: list<array<string, string>>}|null
     */
    private function ideas(array $waiting): ?array
    {
        $suggestions = $this->createStub(SuggestionsInterface::class);
        $suggestions->method('review')->willReturnCallback(
            static fn (int $menu, int $store): array => ['items' => $menu === 7 ? $waiting[$store] : []]
        );
        $counts = $this->createStub(WaitingSuggestionsInterface::class);
        $counts->method('byStoreView')->willReturn([7 => array_filter(array_map('count', $waiting))]);

        return (new NumberIdeas($suggestions, $counts))->of(7, array_keys($waiting));
    }

    /**
     * @param bool $drafted Whether a model made it
     * @param string $action
     * @param string $title
     * @param string $reason
     * @return array<string, mixed>
     */
    private function item(bool $drafted, string $action, string $title, string $reason): array
    {
        return [
            'ai' => $drafted, 'action' => $action, 'title' => $title, 'reason' => $reason, 'target' => 'news',
            'proposed' => 'About', 'current' => '', 'location' => '',
        ];
    }
}
