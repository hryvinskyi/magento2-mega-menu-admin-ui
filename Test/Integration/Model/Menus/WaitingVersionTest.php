<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Model\Menus;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenusDocument;
use Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture\ShopMenus;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\TestFramework\Fixture\AppArea;
use Magento\TestFramework\Fixture\AppIsolation;
use Magento\TestFramework\Fixture\DbIsolation;
use Magento\TestFramework\Helper\Bootstrap;
use Magento\TestFramework\ObjectManager;
use PHPUnit\Framework\TestCase;

/**
 * A campaign in effect that a store view was not given yet is told on the menu's row, even when it changes nothing of
 * the bar the row shows
 */
#[AppArea('adminhtml'), AppIsolation(true), DbIsolation(true)]
class WaitingVersionTest extends TestCase
{
    public function testACampaignThatChangesOnlyALinkInADropdownIsToldUntilTheStorefrontIsGivenIt(): void
    {
        $objects = Bootstrap::getObjectManager();
        self::assertInstanceOf(ObjectManager::class, $objects);
        $start = new \DateTimeImmutable('2030-06-01T10:00:00Z');
        $now = $start->modify('-1 second');
        $clock = $this->createStub(UtcClockInterface::class);
        $clock->method('now')->willReturnCallback(static function () use (&$now): \DateTimeImmutable {
            return $now;
        });
        $objects->addSharedInstance($clock, UtcClockInterface::class, true);
        $id = ShopMenus::create('Summer bags', MenuInterface::PLACE_HEADER, [1])->getId();
        ShopMenus::draft($id, ['Bags' => ['Totes']]);
        ShopMenus::publish($id);
        $parser = $objects->get(TreeParserInterface::class);
        $editing = $objects->get(VersionEditingInterface::class);
        $page = $objects->get(MenusDocument::class);
        self::assertInstanceOf(TreeParserInterface::class, $parser);
        self::assertInstanceOf(VersionEditingInterface::class, $editing);
        self::assertInstanceOf(MenusDocument::class, $page);
        $editing->saveCampaign(
            $id,
            'Summer',
            $parser->parseChanges('[{"op":"set","id":"i_totes","link":{"k":"url","u":"/summer-totes"}}]'),
            $start->format('Y-m-d H:i:s'),
            '2030-07-01 10:00:00',
            ShopMenus::ACTOR
        );
        self::assertSame([], $page->build()['menus'][0]['notes']);

        $now = $start;
        self::assertSame(
            [['code' => 'waitingCampaign', 'name' => 'Summer', 'date' => '1 Jun', 'stores' => []]],
            $page->build()['menus'][0]['notes']
        );
    }
}
