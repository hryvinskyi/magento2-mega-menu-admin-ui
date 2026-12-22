<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Versions\OwnVersions;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * A request about a version reaches only a version of the menu its address names, and a request about a campaign
 * only a campaign: anything else is not found, so no page of one menu can end, delete or restore a version of
 * another, and no campaign action can reach the draft or a published version
 */
class OwnVersionsTest extends TestCase
{
    private const MENU = 7;
    private const OTHER_MENU = 8;
    private const VERSION = 31;

    /**
     * @return array<string, array{int, string, bool, bool}>
     */
    public static function versions(): array
    {
        return [
            'a campaign of the menu, asked as a campaign' => [self::MENU, VersionInterface::KIND_CAMPAIGN, true, true],
            'a campaign of another menu' => [self::OTHER_MENU, VersionInterface::KIND_CAMPAIGN, true, false],
            'a published version of the menu, asked as a campaign' => [
                self::MENU,
                VersionInterface::KIND_REGULAR,
                true,
                false,
            ],
            'a published version of the menu, asked as any version' => [
                self::MENU,
                VersionInterface::KIND_REGULAR,
                false,
                true,
            ],
            'a published version of another menu, asked as any version' => [
                self::OTHER_MENU,
                VersionInterface::KIND_REGULAR,
                false,
                false,
            ],
        ];
    }

    #[DataProvider('versions')]
    public function testAVersionIsReachedOnlyThroughItsOwnMenu(
        int $ownerId,
        string $kind,
        bool $asCampaign,
        bool $found
    ): void {
        $version = $this->createStub(VersionInterface::class);
        $version->method('getId')->willReturn(self::VERSION);
        $version->method('getMenuId')->willReturn($ownerId);
        $version->method('getKind')->willReturn($kind);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('get')->willReturnMap([[self::VERSION, $version]]);
        $own = new OwnVersions($versions);

        try {
            $reached = $asCampaign ? $own->campaignOf(self::MENU, self::VERSION) : $own->of(self::MENU, self::VERSION);
        } catch (NoSuchEntityException) {
            $reached = null;
        }

        self::assertSame($found ? $version : null, $reached);
    }
}
