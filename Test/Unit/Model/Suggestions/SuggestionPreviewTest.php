<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Suggestions;

use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionPreview;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ComparisonPreviews;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuDesignInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Version\DraftContentInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\TestCase;

class SuggestionPreviewTest extends TestCase
{
    public function testTheRegroupingShowsBothCandidateTreesInTheEffectiveDesignAndOpensTheirPanel(): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $before = $this->createStub(TreeInterface::class);
        $after = $this->createStub(TreeInterface::class);
        $panel = $this->createStub(PartInterface::class);
        $panel->method('getId')->willReturn('bags');
        $before->method('parentOf')->willReturnMap([['categories', $panel], ['bags', null]]);
        $service->expects(self::once())->method('preview')->with(3, 5, 1, 7, 'live', 'group')
            ->willReturn(['before' => $before, 'after' => $after]);
        $service->method('review')->willReturn(['items' => [
            ['id' => 'group', 'action' => 'regroup', 'target' => 'categories'],
        ]]);
        $design = $this->createStub(MenuDesignInterface::class);
        $regular = $this->createStub(VersionInterface::class);
        $regular->method('getDesign')->willReturn($design);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('regularInEffect')->willReturn($regular);
        $left = $this->createStub(DraftContentInterface::class);
        $right = $this->createStub(DraftContentInterface::class);
        $content = $this->createStub(DraftContentFactoryInterface::class);
        $content->method('create')->willReturnMap([[$before, $design, null, $left], [$after, $design, null, $right]]);
        $frames = $this->createMock(ComparisonPreviews::class);
        $frames->expects(self::once())->method('of')->with(
            3,
            5,
            '2026-02-01',
            self::identicalTo($left),
            self::identicalTo($right)
        )->willReturn(['regular' => 'left', 'selected' => 'right']);
        $clocks = $this->createMock(StoreClocksInterface::class);
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturn(new \DateTimeImmutable('2026-02-01'));
        $clocks->expects(self::once())->method('forStore')->with(5)->willReturn($clock);
        $preview = new SuggestionPreview($service, $versions, $content, $frames, $clocks);
        self::assertSame(
            ['regular' => 'left', 'selected' => 'right', 'open' => 'bags'],
            $preview->compare(3, 5, 1, 7, 'live', 'group')
        );
    }
}
