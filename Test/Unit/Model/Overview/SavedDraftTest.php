<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\LinkedNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\SavedDraft;
use Hryvinskyi\MegaMenuAdminUi\Test\Unit\Fake\PlainDates;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenu\Model\Tree\Tree;
use Hryvinskyi\MegaMenu\Test\Unit\Fake\CheckFixture;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * What the saved draft of a menu would change once published
 */
class SavedDraftTest extends TestCase
{
    private const CHANGE = ['kind' => 'added', 'partId' => 'new', 'holderId' => '', 'position' => 0, 'fields' => []];

    public function testADraftOfAMenuNeverPublishedIsMeasuredAgainstNothing(): void
    {
        $draft = $this->draft(null, [], true);

        self::assertFalse($draft['published']);
        self::assertSame(['2026-11-17 09:00:00', null, null], [$draft['saved']['at'], $draft['tree'], $draft['base']]);
    }

    /**
     * What changed in the tree, whether publishing the draft moves the menu, and whether both trees travel
     *
     * @return array<string, array{list<array<string, mixed>>, bool, bool}>
     */
    public static function drafts(): array
    {
        return [
            'nothing changed' => [[], false, false],
            'a part added' => [[self::CHANGE], false, true],
            'the menu moves' => [[], true, true],
        ];
    }

    /**
     * @param list<array<string, mixed>> $changes
     * @param bool $moves
     * @param bool $told
     */
    #[DataProvider('drafts')]
    public function testOnlyADraftThatChangesSomethingCarriesItsTrees(
        array $changes,
        bool $moves,
        bool $told
    ): void {
        $live = new Tree([CheckFixture::part('old', 'item')]);
        $draft = $this->draft($live, $changes, $moves);

        self::assertTrue($draft['published']);
        self::assertSame($moves, $draft['placementChanged']);
        self::assertSame($changes, $draft['changes']);
        self::assertSame($told ? ['draft', 'live'] : [null, null], [$draft['tree'], $draft['base']]);
    }

    /**
     * @param TreeInterface|null $live
     * @param list<array<string, mixed>> $changes
     * @param bool $moves
     * @return array{saved: array{at: string}, published: bool, placementChanged: bool, tree: string|null,
     *     base: string|null, changes: list<array<string, mixed>>}
     */
    private function draft(?TreeInterface $live, array $changes, bool $moves): array
    {
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturn(
            $this->createConfiguredStub(VersionInterface::class, ['getSavedAt' => '2026-11-17 09:00:00'])
        );
        $versions->method('regularInEffect')->willReturn(
            $live === null ? null : $this->createStub(VersionInterface::class)
        );
        $edited = $this->createStub(EditedVersions::class);
        $edited->method('open')->willReturn([
            'tree' => new Tree(),
            'fromTree' => $live,
            'changes' => ['tree' => $changes, 'design' => []],
        ]);
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('print')->willReturnCallback(
            static fn (TreeInterface $tree): string => $tree === $live ? 'live' : 'draft'
        );

        return (new SavedDraft(
            $edited,
            $versions,
            $this->createConfiguredStub(PublishingOutlookInterface::class, ['movesMenu' => $moves]),
            $parser,
            new LinkedNames($this->createStub(TreeLinksInterface::class)),
            new Moments(new PlainDates())
        ))->of($this->createStub(MenuInterface::class), 1);
    }
}
