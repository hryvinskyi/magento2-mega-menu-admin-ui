<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\LiveMenu;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\MenuCampaigns;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Menu\MenuDesignReaderInterface;
use Hryvinskyi\MegaMenuApi\Api\Preview\KeptDraftsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use PHPUnit\Framework\TestCase;

#[AppArea('adminhtml'), DbIsolation(true)]
class LivePreviewTest extends TestCase
{
    public function testTheSignedGuestVisitKeepsOnlyTheWinningOverlayAndRegularDesignWithoutWriting(): void
    {
        $menu = ShopMenus::create('Overview', MenuInterface::PLACE_HEADER, [1]);
        $id = $menu->getId();
        ShopMenus::draft($id, ['Bags' => [], 'Sale' => [], 'News' => []]);
        $start = MenuCampaigns::STARTS_LATER;
        $live = $this->service(LiveMenu::class);
        self::assertNull($live->at($menu, [1], $start), 'A menu never published has nothing to show.');

        $versions = $this->service(MenuVersionsInterface::class);
        $tree = $versions->draftOf($id)->getTree();
        self::assertNotNull($tree);
        $design = $this->service(MenuDesignReaderInterface::class)->read(['align' => 'center']);
        $this->service(VersionEditingInterface::class)->saveDraft(
            $id,
            $this->service(DraftContentFactoryInterface::class)->create($tree, $design),
            ShopMenus::ACTOR
        );
        ShopMenus::publish($id);
        ShopMenus::campaign($id, 'Long sale', 'Sale', $start, MenuCampaigns::ENDS_LATER);
        ShopMenus::campaign($id, 'Flash', 'News', $start, '2099-03-03 00:00:00');
        MenuCampaigns::save($id, 'Undated', null, null);
        ShopMenus::draft($id, ['Ideas' => []]);
        $lookup = $this->service(WrittenMenuLookupInterface::class);
        $before = $lookup->writtenMenuOf($id, 1)?->getHead()->getRevision();
        foreach ([
            '2099-03-01' => ['i_bags', 'i_sale', 'i_news'],
            '2099-03-02' => ['i_news', 'i_bags', 'i_sale'],
            '2099-03-03' => ['i_sale', 'i_bags', 'i_news'],
        ] as $day => $ids) {
            $address = $live->at($menu, [1], $day . ' 12:00:00')['preview']['addresses'][1] ?? null;
            self::assertIsString($address);
            parse_str((string)parse_url($address, PHP_URL_QUERY), $query);
            self::assertTrue(is_string($query['sig'] ?? null) && $query['sig'] !== '');
            self::assertSame(['1', '0', 'home', $day], [
                $query['store'] ?? null, $query['group'] ?? null, $query['page'] ?? null, $query['day'] ?? null,
            ]);
            $token = $query['draft'] ?? null;
            self::assertIsString($token);
            $kept = $this->service(KeptDraftsInterface::class)->contentOf($token, $id);
            self::assertNotNull($kept);
            self::assertSame($ids, $kept->getTree()->getIds());
            self::assertSame('center', $kept->getDesign()->getAlign());
        }
        self::assertSame(['Ideas'], ShopMenus::draftBar($id));
        self::assertSame($before, $lookup->writtenMenuOf($id, 1)?->getHead()->getRevision());
    }

    /**
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private function service(string $type): object
    {
        $service = Bootstrap::getObjectManager()->get($type);
        self::assertInstanceOf($type, $service);

        return $service;
    }
}
