<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedChanges;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedVersion;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DesignAndPlacement;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Timeline;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingOutlookInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Which versions of a menu the Versions page lists, and what each is compared with
 *
 * A draft that would change nothing is no version of the list, though it is still named with its revision, since
 * a restore replaces it. The placement counts as a change of the draft like its tree and its Design.
 *
 * @phpstan-import-type ChangesShape from DescribedChanges
 */
class TimelineTest extends TestCase
{
    private const DRAFT = 30;
    private const CAMPAIGN = 20;
    private const NONE = ['tree' => [], 'design' => []];
    private const ONE = [
        'tree' => [['kind' => 'removed', 'partId' => 'i_bags', 'holderId' => '', 'position' => 0, 'fields' => []]],
        'design' => [],
    ];

    /**
     * @return array<string, array{bool, ChangesShape, bool, bool}>
     */
    public static function drafts(): array
    {
        $design = ['tree' => [], 'design' => [['field' => 'align', 'before' => null, 'after' => '"center"']]];

        return [
            'the first draft of a menu, which has nothing to differ from' => [false, self::NONE, true, true],
            'nothing differs from what is live' => [true, self::NONE, false, false],
            'its tree differs' => [true, self::ONE, false, true],
            'its Design differs' => [true, $design, false, true],
            'publishing it moves the menu' => [true, self::NONE, true, true],
        ];
    }

    /**
     * @param ChangesShape $changes
     */
    #[DataProvider('drafts')]
    public function testADraftIsAVersionOfTheListOnlyWhenPublishingItWouldChangeSomething(
        bool $published,
        array $changes,
        bool $moves,
        bool $listed
    ): void {
        $answer = $this->timeline(
            $published ? [$this->regular(1)] : [],
            $changes,
            $moves
        )->of($this->menu());

        self::assertSame($published && $moves, $answer['placementChanged']);
        self::assertSame($listed, in_array(self::DRAFT, array_column($answer['versions'], 'id'), true));
        self::assertSame(['version' => self::DRAFT, 'revision' => 6], $answer['draft']);
    }

    public function testAPublishedVersionWithoutANoteIsComparedWithTheOneKeptBeforeIt(): void
    {
        $answer = $this->timeline(
            [$this->regular(9, 'Small leather goods as tabs'), $this->regular(8), $this->regular(6)],
            self::NONE,
            false
        )->of($this->menu());

        self::assertSame(
            [self::CAMPAIGN => 9, 9 => null, 8 => 6, 6 => null],
            array_column($answer['versions'], 'comparedWith', 'id')
        );
        self::assertSame([self::CAMPAIGN, 8], array_column($answer['changes'], 'version'));
        self::assertEqualsCanonicalizing([self::DRAFT, self::CAMPAIGN, 9, 8, 6], array_keys($answer['trees']));
    }

    /**
     * The timeline of a menu with a draft, a campaign and the published versions given, the first of which is live
     *
     * @param list<VersionInterface> $regulars Newest first
     * @param ChangesShape $draftChanges
     * @param bool $moves
     * @return Timeline
     */
    private function timeline(array $regulars, array $draftChanges, bool $moves): Timeline
    {
        $draft = $this->version(self::DRAFT, VersionInterface::KIND_DRAFT);
        $campaign = $this->version(self::CAMPAIGN, VersionInterface::KIND_CAMPAIGN);
        $live = $regulars[0] ?? null;
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('listOf')->willReturn($live === null ? [$draft] : [$draft, $campaign, ...$regulars]);
        $versions->method('regularInEffect')->willReturn($live);
        $versions->method('draftOf')->willReturn($draft);

        $opened = [
            'tree' => $this->createStub(TreeInterface::class),
            'fromTree' => $live?->getTree(),
            'campaignBase' => $live ?? $draft,
        ];
        $edited = $this->createStub(EditedVersions::class);
        $edited->method('open')->willReturnCallback(static fn (MenuInterface $menu, int $versionId): array => [
            self::DRAFT => ['changes' => $draftChanges, 'placement' => ['place' => 'header', 'storeIds' => [1, 3]]],
            self::CAMPAIGN => [
                'changes' => self::ONE,
                'placement' => ['place' => $menu->getPlace(), 'storeIds' => $menu->getStoreIds()],
            ],
        ][$versionId] + $opened);
        $changes = $this->createStub(DescribedChanges::class);
        $changes->method('of')->willReturn(self::ONE);
        $described = $this->createStub(DescribedVersion::class);
        $described->method('of')->willReturnCallback(static fn (VersionInterface $version): array => [
            'id' => $version->getId(),
            'kind' => $version->getKind(),
            'name' => '',
            'startsAt' => null,
            'endsAt' => null,
            'revision' => $version->getRevision(),
            'note' => $version->getNote(),
        ]);

        return new Timeline(
            $versions,
            $edited,
            $described,
            $changes,
            $this->createStub(DesignAndPlacement::class),
            $this->createStub(Moments::class),
            $this->createConfiguredStub(PublishingOutlookInterface::class, ['movesMenu' => $moves])
        );
    }

    private function menu(): MenuInterface
    {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getPlace')->willReturn(MenuInterface::PLACE_HEADER);
        $menu->method('getStoreIds')->willReturn([1, 3]);

        return $menu;
    }

    private function regular(int $number, string $note = ''): VersionInterface
    {
        $version = $this->version($number, VersionInterface::KIND_REGULAR);
        $version->method('getNumber')->willReturn($number);
        $version->method('getNote')->willReturn($note);

        return $version;
    }

    private function version(int $id, string $kind): VersionInterface&\PHPUnit\Framework\MockObject\Stub
    {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn($id);
        $version->method('getKind')->willReturn($kind);
        $version->method('getRevision')->willReturn(6);
        $version->method('getTree')->willReturn($this->createStub(TreeInterface::class));

        return $version;
    }
}
