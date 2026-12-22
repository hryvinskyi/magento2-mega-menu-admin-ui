<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\StoreViewListInterface;
use Hryvinskyi\Clock\Api\StoreClocksInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedChanges;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedVersion;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPreviews;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditedVersions;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorStores;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\LinkedNames;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Version\VersionContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\TreeLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\AuthorizationInterface;
use PHPUnit\Framework\TestCase;

class EditedVersionsTest extends TestCase
{
    private const ORIGINAL = '{"v":1,"kids":[{"id":"i_1","k":"item","link":{"k":"cat","id":11}}]}';
    private const OFFER = '{"v":1,"kids":[{"id":"i_2","k":"item","link":{"k":"cat","id":12}}]}';

    public function testSwitchingToACampaignKeepsBothSetsOfCategoryNamesInEditorStoreOrder(): void
    {
        $loaded = $this->editor(self::ORIGINAL, self::OFFER)->loaded(5, 42);

        self::assertArrayHasKey('comparisonBase', $loaded);
        $base = $loaded['comparisonBase'];
        self::assertNotNull($base);
        self::assertSame(self::ORIGINAL, $base['tree']);
        self::assertSame([2 => 'Bags', 7 => 'Taschen'], array_column($base['linked'], 'name', 'storeId'));
        self::assertSame([2 => 'Sale', 7 => 'Angebote'], array_column($loaded['linked'], 'name', 'storeId'));
        self::assertArrayHasKey('previewToken', $loaded);
        self::assertNull($loaded['previewToken']);
    }

    public function testAnUnpublishedDraftHasNoComparisonButStillNamesItsLinksInTheDefaultView(): void
    {
        $loaded = $this->editor(null, self::OFFER, [99], mayChange: false)->loaded(5, null);

        self::assertArrayHasKey('comparisonBase', $loaded);
        self::assertNull($loaded['comparisonBase']);
        self::assertSame([2 => 'Sale'], array_column($loaded['linked'], 'name', 'storeId'));
        self::assertArrayHasKey('previewToken', $loaded);
        self::assertNull($loaded['previewToken']);
    }

    public function testAReadOnlyCampaignMatchingItsBaseStillGetsAPreviewAndSharesOneNameLookupPerView(): void
    {
        $loaded = $this->editor(self::ORIGINAL, self::ORIGINAL, mayChange: false)->loaded(5, 42);

        self::assertArrayHasKey('comparisonBase', $loaded);
        $base = $loaded['comparisonBase'];
        self::assertNotNull($base);
        self::assertSame(['Bags', 'Taschen'], array_column($base['linked'], 'name'));
        self::assertSame($base['linked'], $loaded['linked']);
        self::assertSame('selected', $loaded['previewToken'] ?? null);
    }

    /**
     * @param list<int> $served
     */
    private function editor(
        ?string $before,
        string $after,
        array $served = [7, 99, 2],
        bool $mayChange = true
    ): EditedVersions {
        $menu = $this->createStub(MenuInterface::class);
        $menu->method('getId')->willReturn(5);
        $menu->method('getStoreIds')->willReturn($served);
        $menus = $this->createStub(MenuRepositoryInterface::class);
        $menus->method('get')->willReturn($menu);
        $version = $this->createStub(VersionInterface::class);
        $version->method('getMenuId')->willReturn(5);
        $kind = $before === null ? VersionInterface::KIND_DRAFT : VersionInterface::KIND_CAMPAIGN;
        $version->method('getKind')->willReturn($kind);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('get')->willReturnMap([[42, $version]]);
        $versions->method('draftOf')->willReturn($version);

        $from = $before === null ? null : $this->createStub(TreeInterface::class);
        $to = $this->createStub(TreeInterface::class);
        $content = $this->createStub(VersionContentInterface::class);
        $content->method('of')->willReturn([
            'tree' => $to,
            'campaignBase' => $version,
            'fromTree' => $from,
            'design' => [],
            'fromDesign' => null,
            'placement' => ['place' => MenuInterface::PLACE_MANUAL, 'storeIds' => $served],
        ]);
        $parser = $this->createStub(TreeParserInterface::class);
        $parser->method('print')->willReturnMap([[$from, $before], [$to, $after]]);
        $links = $this->createMock(TreeLinksInterface::class);
        $links->expects($before === $after ? $this->exactly(2) : $this->any())
            ->method('inTree')->willReturnCallback(function (TreeInterface $tree, int $store) use ($parser): array {
                $original = $parser->print($tree) === self::ORIGINAL;
                $names = $original ? [2 => 'Bags', 7 => 'Taschen'] : [2 => 'Sale', 7 => 'Angebote'];
                $thing = $this->createStub(LinkedThingInterface::class);
                $thing->method('getName')->willReturn($names[$store]);
                $thing->method('getReference')->willReturn(['k' => 'cat', 'id' => $original ? 11 : 12]);

                return [$thing];
            });

        $described = $this->createStub(DescribedVersion::class);
        $described->method('of')->willReturn(['kind' => $kind]);
        $previews = $this->createMock(DraftPreviews::class);
        if ($mayChange || $kind === VersionInterface::KIND_DRAFT) {
            $previews->expects(self::never())->method('keep');
        } else {
            $previews->expects(self::once())->method('keep')
                ->with(5, $after, [], ['place' => MenuInterface::PLACE_MANUAL, 'storeIds' => $served], null)
                ->willReturn(['token' => 'selected']);
        }

        return new EditedVersions(
            $menus,
            $versions,
            $described,
            $this->createStub(DescribedChanges::class),
            $parser,
            [$kind => $content],
            $this->stores(),
            new LinkedNames($links),
            $this->createConfiguredStub(AuthorizationInterface::class, ['isAllowed' => $mayChange]),
            $previews
        );
    }

    private function stores(): EditorStores
    {
        $list = $this->createStub(StoreViewListInterface::class);
        $list->method('all')->willReturn([
            ['id' => 2, 'name' => 'English', 'home' => '/en/'],
            ['id' => 7, 'name' => 'Deutsch', 'home' => '/de/'],
        ]);
        $shop = $this->createStub(StoreViews::class);
        $shop->method('defaultId')->willReturn(2);

        return new EditorStores(
            $list,
            $this->createStub(ThemeFamiliesInterface::class),
            $this->createStub(HeaderTakeover::class),
            $this->createStub(StoreClocksInterface::class),
            $shop,
            $this->createStub(ScopeConfigInterface::class)
        );
    }
}
