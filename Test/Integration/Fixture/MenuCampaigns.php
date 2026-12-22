<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Integration\Fixture;

use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\VersionEditingInterface;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\TestFramework\Helper\Bootstrap;

/**
 * Sets up and reads back a menu's campaigns and the shop's time, through the engine's published contracts only
 */
class MenuCampaigns
{
    /** A campaign that runs a week, long after any test has run */
    public const STARTS_LATER = '2099-03-02 00:00:00';
    public const ENDS_LATER = '2099-03-09 00:00:00';

    /**
     * Save a campaign that changes nothing yet
     *
     * @param int $menuId
     * @param string $name
     * @param string|null $startsAt An instant in UTC; null, with $endsAt null, for no dates
     * @param string|null $endsAt
     * @return VersionInterface
     */
    public static function save(int $menuId, string $name, ?string $startsAt, ?string $endsAt): VersionInterface
    {
        return self::service(VersionEditingInterface::class)
            ->saveCampaign($menuId, $name, [], $startsAt, $endsAt, ShopMenus::ACTOR);
    }

    /**
     * Read a version again
     *
     * @param int $versionId
     * @return VersionInterface
     * @throws \Magento\Framework\Exception\NoSuchEntityException When it is gone
     */
    public static function get(int $versionId): VersionInterface
    {
        return self::service(MenuVersionsInterface::class)->get($versionId);
    }

    /**
     * Every campaign of a menu, newest first
     *
     * @param int $menuId
     * @return list<VersionInterface>
     */
    public static function of(int $menuId): array
    {
        return array_values(array_filter(
            self::service(MenuVersionsInterface::class)->listOf($menuId),
            static fn (VersionInterface $version): bool => $version->getKind() === VersionInterface::KIND_CAMPAIGN
        ));
    }

    /**
     * The instant in UTC at which the shop's clocks show a time of day, read in the default scope's time zone
     *
     * @param string $shopTime `Y-m-d H:i`
     * @return string `Y-m-d H:i:s`
     */
    public static function instantOf(string $shopTime): string
    {
        $zone = self::service(ScopeConfigInterface::class)->getValue('general/locale/timezone');

        return (new \DateTimeImmutable($shopTime, new \DateTimeZone(is_string($zone) && $zone !== '' ? $zone : 'UTC')))
            ->setTimezone(new \DateTimeZone('UTC'))
            ->format('Y-m-d H:i:s');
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
