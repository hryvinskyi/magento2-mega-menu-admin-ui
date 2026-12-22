<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuManagementInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\NewMenuFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\PublishingInterface;
use Hryvinskyi\MegaMenuApi\Api\TreeParserInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\DraftContentFactoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\TestFramework\Helper\Bootstrap;

/**
 * Sets up the shop's menus the way an admin's work leaves them, through the engine's published contracts only:
 * created, given a draft, published, given a campaign
 *
 * An item is given as its title, with the titles of the items of its dropdown; every item links to an address, so
 * no catalogue data decides whether it is written.
 */
class ShopMenus
{
    /** Who the menus are changed by, unless a test says otherwise */
    public const ACTOR = 'anna';

    /**
     * Create a menu whose draft starts empty
     *
     * @param string $name
     * @param string $place One of MenuInterface's PLACE_* constants
     * @param list<int> $storeIds
     * @return MenuInterface
     */
    public static function create(string $name, string $place, array $storeIds): MenuInterface
    {
        $newMenu = self::service(NewMenuFactoryInterface::class)->create($name, $place, $storeIds, 'empty');

        return self::service(MenuManagementInterface::class)->create($newMenu, self::ACTOR);
    }

    /**
     * Replace a menu's draft with a bar of items
     *
     * @param int $menuId
     * @param array<string, list<string>> $bar Item title → the titles of its dropdown's items, none for no dropdown
     * @return void
     */
    public static function draft(int $menuId, array $bar): void
    {
        $kids = [];
        foreach ($bar as $title => $dropdown) {
            $item = self::item($title);
            if ($dropdown !== []) {
                $item['sub'] = 'drop';
                $item['kids'] = array_map(static fn (string $inner): array => self::item($inner), $dropdown);
            }
            $kids[] = $item;
        }
        $tree = self::service(TreeParserInterface::class)->parse(
            (string) json_encode(['v' => 1, 'kids' => $kids], JSON_THROW_ON_ERROR)
        );
        self::saveDraft($menuId, $tree);
    }

    /**
     * Replace the tree of a menu's draft, the Design it holds kept
     *
     * @param int $menuId
     * @param TreeInterface $tree
     * @return void
     */
    public static function saveDraft(int $menuId, TreeInterface $tree): void
    {
        $design = self::service(MenuVersionsInterface::class)->draftOf($menuId)->getDesign()
            ?? throw new \LogicException('A draft holds a Design.');
        self::service(VersionEditingInterface::class)->saveDraft(
            $menuId,
            self::service(DraftContentFactoryInterface::class)->create($tree, $design),
            self::ACTOR
        );
    }

    /**
     * The titles of the items of a menu's draft bar, in their order
     *
     * @param int $menuId
     * @return list<string>
     * @throws \Magento\Framework\Exception\NoSuchEntityException When no menu has the id
     */
    public static function draftBar(int $menuId): array
    {
        $titles = [];
        $draft = self::service(MenuVersionsInterface::class)->draftOf($menuId);
        foreach ($draft->getTree()?->getParts() ?? [] as $part) {
            $titles[] = $part->getValues()->child('t')->text('*');
        }

        return $titles;
    }

    /**
     * Publish a menu's draft; the engine writes the menu of each store view it serves
     *
     * @param int $menuId
     * @return void
     */
    public static function publish(int $menuId): void
    {
        self::service(PublishingInterface::class)->publish($menuId, self::ACTOR);
    }

    /**
     * Save a campaign that moves one item of the bar to its front
     *
     * @param int $menuId
     * @param string $name
     * @param string $itemTitle The item moved, by its title
     * @param string $startsAt An instant in UTC
     * @param string $endsAt An instant in UTC
     * @return void
     */
    public static function campaign(
        int $menuId,
        string $name,
        string $itemTitle,
        string $startsAt,
        string $endsAt
    ): void {
        $changes = self::service(TreeParserInterface::class)->parseChanges(
            (string) json_encode([['op' => 'move', 'id' => self::id($itemTitle), 'to' => 0]], JSON_THROW_ON_ERROR)
        );
        self::service(VersionEditingInterface::class)
            ->saveCampaign($menuId, $name, $changes, $startsAt, $endsAt, self::ACTOR);
    }

    /**
     * Read a menu again
     *
     * @param int $menuId
     * @return MenuInterface
     * @throws \Magento\Framework\Exception\NoSuchEntityException When it does not exist
     */
    public static function get(int $menuId): MenuInterface
    {
        return self::service(MenuRepositoryInterface::class)->get($menuId);
    }

    /**
     * The names of every menu of the shop, by name
     *
     * @return list<string>
     */
    public static function names(): array
    {
        return array_map(
            static fn (MenuInterface $menu): string => $menu->getName(),
            self::service(MenuRepositoryInterface::class)->getList()
        );
    }

    /**
     * An item of the tree that links to an address made from its title
     *
     * @param string $title
     * @return array<string, mixed>
     */
    private static function item(string $title): array
    {
        return [
            'id' => self::id($title),
            'k' => 'item',
            't' => ['*' => $title],
            'link' => ['k' => 'url', 'u' => '/' . strtolower(str_replace(' ', '-', $title))],
        ];
    }

    /**
     * The part identifier of the item with a title
     *
     * @param string $title
     * @return string
     */
    private static function id(string $title): string
    {
        return 'i_' . strtolower(str_replace(' ', '_', $title));
    }

    /**
     * @template T of object
     * @param class-string<T> $type
     * @return T
     */
    private static function service(string $type): object
    {
        $service = Bootstrap::getObjectManager()->get($type);
        if (!$service instanceof $type) {
            throw new \LogicException($type . ' is not bound in the test application.');
        }

        return $service;
    }
}
