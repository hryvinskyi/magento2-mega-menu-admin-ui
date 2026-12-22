<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuForVisitInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactoryInterface;
use Magento\Customer\Api\Data\GroupInterface;

/**
 * What a guest gets on the home page on a shop day: the version live in each part of it, and the bar it draws
 *
 * The parts are DaySpans' own; neighbours that show the same version with the same bar are answered as one. A part
 * in which nothing was live says whether the versions of that time are still kept: a menu is not published before
 * its first version, but when the first versions are no longer kept nobody can say what an earlier day showed.
 *
 * Bars are drawn from the catalogue as it is now, since the shop keeps no other.
 *
 * @phpstan-import-type DayShape from DaySpans
 * @phpstan-type ShownShape array{
 *     version: array{id: int, kind: string, name: string, number: int|null}|null,
 *     bar: list<array{title: string, badge: string}>,
 *     kept: bool
 * }
 * @phpstan-type DaySpanShape array{
 *     from: string|null,
 *     until: string|null,
 *     version: array{id: int, kind: string, name: string, number: int|null}|null,
 *     bar: list<array{title: string, badge: string}>,
 *     kept: bool
 * }
 */
class DayPreview
{
    private const FIRST_VERSION = 1;

    /**
     * @param MenuRepositoryInterface $menus
     * @param VersionStoreView $stores
     * @param DaySpans $spans
     * @param ScheduledMenuInterface $schedule
     * @param MenuVersionsInterface $versions
     * @param Moments $moments
     * @param VisitFactoryInterface $visits
     * @param MenuForVisitInterface $storefront
     * @param string $homePage
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly VersionStoreView $stores,
        private readonly DaySpans $spans,
        private readonly ScheduledMenuInterface $schedule,
        private readonly MenuVersionsInterface $versions,
        private readonly Moments $moments,
        private readonly VisitFactoryInterface $visits,
        private readonly MenuForVisitInterface $storefront,
        private readonly string $homePage
    ) {
    }

    /**
     * Get what each part of a day shows
     *
     * @param int $menuId
     * @param DayShape $day
     * @return array{spans: non-empty-list<DaySpanShape>} In time order, with the hours of the changes between them
     */
    public function of(int $menuId, array $day): array
    {
        $menu = $this->menus->get($menuId);
        $storeId = $this->stores->of($menu)['storeId'];
        $parts = [];
        foreach ($this->spans->of($menuId, $day) as $span) {
            $shown = $this->shownAt($menu, $storeId, $day['day'], $span['at']);
            $last = array_key_last($parts);
            if ($last !== null && $parts[$last]['shown'] === $shown) {
                $parts[$last]['until'] = $span['until'];
                continue;
            }
            $parts[] = ['from' => $span['from'], 'until' => $span['until'], 'shown' => $shown];
        }

        return ['spans' => array_map(fn (array $part): array => [
            'from' => $this->moments->ofMaybe($part['from'])['time'] ?? null,
            'until' => $this->moments->ofMaybe($part['until'])['time'] ?? null,
        ] + $part['shown'], $parts)];
    }

    /**
     * What is live at an instant of a day, and the bar a guest gets of it
     *
     * @param MenuInterface $menu
     * @param int $storeId
     * @param string $day The day a rule about the date reads
     * @param string $instant
     * @return ShownShape
     */
    private function shownAt(MenuInterface $menu, int $storeId, string $day, string $instant): array
    {
        $scheduled = $this->schedule->at($menu, $storeId, $instant);
        if ($scheduled === null) {
            return ['version' => null, 'bar' => [], 'kept' => $this->keepsTheFirst($menu->getId())];
        }

        $version = $scheduled['version'];
        $written = $scheduled['menu'];
        $visit = $this->visits->forPage(
            $storeId,
            GroupInterface::NOT_LOGGED_IN_ID,
            $this->homePage,
            null,
            null,
            $day
        );
        $variant = $this->storefront->variantOf($written->getHead(), $visit);

        return [
            'version' => [
                'id' => $version->getId(),
                'kind' => $version->getKind(),
                'name' => $version->getName(),
                'number' => $version->getNumber(),
            ],
            'bar' => array_map(
                static fn (WrittenEntryInterface $entry): array => [
                    'title' => $entry->getTitle(),
                    'badge' => $entry->getBadge(),
                ],
                $this->storefront->prepare($written, $variant)->getEntries()
            ),
            'kept' => true,
        ];
    }

    /**
     * Whether a menu still has everything it ever published: its first version, or no published version at all
     *
     * @param int $menuId
     * @return bool
     */
    private function keepsTheFirst(int $menuId): bool
    {
        $numbers = [];
        foreach ($this->versions->listOf($menuId) as $version) {
            if ($version->getKind() === VersionInterface::KIND_REGULAR) {
                $numbers[] = $version->getNumber();
            }
        }

        return $numbers === [] || min($numbers) === self::FIRST_VERSION;
    }
}
