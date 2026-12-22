<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\Clock\Api\UtcClockInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\AskedPublish;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DescribedKinds;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\FirstPublishCount;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\HeaderTakeover;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\PendingPublish;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\RuleBuilderConfig;
use Hryvinskyi\MegaMenuApi\Api\Config\VersionKeepingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Framework\AuthorizationInterface;
use Magento\Framework\Exception\AuthenticationException;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * What the Versions page of one menu draws: the menu, the shop's other menus to switch to, the versions of the menu
 * and what each changes (Timeline), the publish that waits for its time and the request to publish that stands, the
 * headers a publish of the draft would take, how many categories a first publish shows, how many published versions the
 * shop keeps, the shop's time zone and the moment the page was drawn, and what the admin's role may do
 *
 * What the changes are worded from comes along: the kinds of part, the trees and the names of what they link to, and
 * what a display rule may say, so a rule reads here as it reads in the editor.
 *
 * @phpstan-import-type KindShape from DescribedKinds
 * @phpstan-import-type NamesShape from ComparisonNames
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-import-type PendingShape from PendingPublish
 * @phpstan-import-type AskedShape from AskedPublish
 * @phpstan-import-type TakeoverShape from HeaderTakeover
 * @phpstan-import-type ConfigShape from RuleBuilderConfig
 * @phpstan-import-type TimelineShape from Timeline
 * @phpstan-type VersionsDocumentShape array{
 *     menu: array{id: int, name: string, storeIds: list<int>},
 *     menus: list<array{id: int, name: string}>,
 *     now: MomentShape,
 *     zone: string,
 *     today: string,
 *     storeId: int,
 *     selectedStore: int|null,
 *     storeCode: string,
 *     partKinds: list<KindShape>,
 *     vocabulary: ConfigShape['config'],
 *     trees: NamesShape['trees'],
 *     linked: NamesShape['linked'],
 *     kept: int,
 *     pending: PendingShape|null,
 *     asked: AskedShape|null,
 *     headers: list<TakeoverShape>,
 *     topCategories: int|null,
 *     draft: TimelineShape['draft'],
 *     placement: TimelineShape['placement'],
 *     liveVersion: int|null,
 *     versions: TimelineShape['versions'],
 *     changes: TimelineShape['changes'],
 *     designChanges: TimelineShape['designChanges'],
 *     placementChanged: bool,
 *     may: array{change: bool, publish: bool}
 * }
 */
class VersionsDocument
{
    private const INSTANT = 'Y-m-d H:i:s';

    /**
     * @param MenuRepositoryInterface $menus
     * @param Timeline $timeline
     * @param Moments $moments
     * @param PendingPublish $pending
     * @param AskedPublish $asked
     * @param HeaderTakeover $headers
     * @param FirstPublishCount $firstPublish
     * @param VersionKeepingInterface $keeping
     * @param ShopTime $times
     * @param UtcClockInterface $clock
     * @param AuthorizationInterface $authorization
     * @param VersionStoreView $stores
     * @param DescribedKinds $kinds
     * @param RuleBuilderConfig $vocabulary
     * @param ComparisonNames $names
     */
    public function __construct(
        private readonly MenuRepositoryInterface $menus,
        private readonly Timeline $timeline,
        private readonly Moments $moments,
        private readonly PendingPublish $pending,
        private readonly AskedPublish $asked,
        private readonly HeaderTakeover $headers,
        private readonly FirstPublishCount $firstPublish,
        private readonly VersionKeepingInterface $keeping,
        private readonly ShopTime $times,
        private readonly UtcClockInterface $clock,
        private readonly AuthorizationInterface $authorization,
        private readonly VersionStoreView $stores,
        private readonly DescribedKinds $kinds,
        private readonly RuleBuilderConfig $vocabulary,
        private readonly ComparisonNames $names
    ) {
    }

    /**
     * Build the document of a menu's Versions page
     *
     * @param int $menuId
     * @return VersionsDocumentShape
     * @throws NoSuchEntityException When no menu has the id
     * @throws AuthenticationException When a request to publish stands and no admin is signed in
     * @throws LocalizedException When a version holds nothing the editor can show, which nothing of the module
     *     writes, or the shop's values of a display rule cannot be read
     */
    public function build(int $menuId): array
    {
        $menu = $this->menus->get($menuId);
        $view = $this->stores->of($menu);
        $storeId = $view['storeId'];
        $timeline = $this->timeline->of($menu);
        $now = $this->clock->now()->format(self::INSTANT);

        return [
            'menu' => $this->named($menu) + ['storeIds' => $menu->getStoreIds()],
            'menus' => array_map(fn (MenuInterface $one): array => $this->named($one), $this->menus->getList()),
            'now' => $this->moments->of($now),
            'zone' => $this->times->zone(),
            'today' => $this->times->dayOf($now),
            'storeId' => $storeId,
            'selectedStore' => $view['selectedStore'],
            'storeCode' => $this->stores->codeOf($storeId),
            'partKinds' => $this->kinds->parts(),
            'vocabulary' => $this->vocabulary->config()['config'],
            'kept' => $this->keeping->getKeptVersions(),
            'pending' => $this->pending->of($menuId),
            'asked' => $this->asked->of($menuId),
            'headers' => $this->headers->of($menuId),
            'topCategories' => $this->firstPublish->of($storeId, $timeline['liveVersion'] !== null),
            'draft' => $timeline['draft'],
            'placement' => $timeline['placement'],
            'liveVersion' => $timeline['liveVersion'],
            'versions' => $timeline['versions'],
            'changes' => $timeline['changes'],
            'designChanges' => $timeline['designChanges'],
            'placementChanged' => $timeline['placementChanged'],
            'may' => [
                'change' => $this->authorization->isAllowed(AdminResources::MENUS),
                'publish' => $this->authorization->isAllowed(AdminResources::PUBLISH),
            ],
        ] + $this->names->of($timeline['trees'], $storeId);
    }

    /**
     * A menu as the page names it
     *
     * @param MenuInterface $menu
     * @return array{id: int, name: string}
     */
    private function named(MenuInterface $menu): array
    {
        return ['id' => $menu->getId(), 'name' => $menu->getName()];
    }
}
