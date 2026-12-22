<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Moments;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Config\LeftOutLinksInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\SwitchedOffInterface;

/**
 * The things of the shop a menu links to and does not show, each once, with every place the menu links to it from
 *
 * Whoever switched a page off thinks of the page, not of the links to it. So the links are gathered by what they lead
 * to: what happened to it and when, and which items of the menu that concerns.
 *
 * @phpstan-import-type FoundShape from MenuOutlook
 * @phpstan-import-type MomentShape from Moments
 * @phpstan-type LinkShape array{
 *     finding: FindingInterface,
 *     tree: TreeInterface,
 *     campaign: VersionInterface|null,
 *     part: PartInterface,
 *     place: string
 * }
 * @phpstan-type PlaceShape array{item: string, under: string|null}
 * @phpstan-type LeftOutShape array{
 *     kind: string,
 *     state: string,
 *     name: string,
 *     at: MomentShape|null,
 *     ago: int|null,
 *     views: list<string>,
 *     kept: bool,
 *     version: int|null,
 *     places: list<PlaceShape>
 * }
 */
class LeftOutThings
{
    private const CODE = 'switched_off';

    /**
     * @param array<string,LinkedTargetInterface> $targets Kind of reference → who knows what became of such a thing
     * @param SwitchedOffInterface $switched
     * @param LeftOutLinksInterface $links
     * @param StoreViews $stores
     * @param PartNames $names
     * @param Moments $moments
     * @param ShopDays $days
     */
    public function __construct(
        private readonly array $targets,
        private readonly SwitchedOffInterface $switched,
        private readonly LeftOutLinksInterface $links,
        private readonly StoreViews $stores,
        private readonly PartNames $names,
        private readonly Moments $moments,
        private readonly ShopDays $days
    ) {
    }

    /**
     * Gather the links by what they lead to
     *
     * @param list<FoundShape> $found
     * @param list<int> $storeIds The store views the menu was looked at in
     * @param int $storeId The store view whose names the menu's items are told by
     * @return list<LeftOutShape> `views` is empty for a thing no store view shows; `version` names the campaign when
     *     only a campaign links to it
     */
    public function of(array $found, array $storeIds, int $storeId): array
    {
        $things = [];
        foreach ($found as $one) {
            $facts = $one['finding']->getFacts();
            $kind = (string)($facts['kind'] ?? '');
            $part = $one['tree']->find((string)$one['finding']->getPartId());
            if ($one['finding']->getCode() !== self::CODE || !isset($this->targets[$kind]) || $part === null) {
                continue;
            }
            $place = (string)($facts['place'] ?? '');
            $things[$kind . '|' . $this->referenceAt($part, $place)][] = $one + ['part' => $part, 'place' => $place];
        }
        $rows = [];
        foreach ($things as $links) {
            $rows[] = $this->thing($links, $storeIds, $storeId);
        }

        return $rows;
    }

    /**
     * One thing with every link that leads to it
     *
     * @param non-empty-list<LinkShape> $links
     * @param list<int> $storeIds
     * @param int $storeId
     * @return LeftOutShape
     */
    private function thing(array $links, array $storeIds, int $storeId): array
    {
        $kind = (string)($links[0]['finding']->getFacts()['kind'] ?? '');
        $reference = $this->referenceAt($links[0]['part'], $links[0]['place']);
        $missing = $places = [];
        $version = $links[0]['campaign']?->getId();
        foreach ($links as $link) {
            $in = $link['finding']->getStoreId();
            $missing = [...$missing, ...($in === null ? $storeIds : [$in])];
            $version = $link['campaign'] === null ? null : $version;
            $places[$link['part']->getId() . '|' . $link['place']] = [
                'item' => $this->names->ofItemAbove($link['tree'], $link['part'], $storeId),
                'under' => $this->names->ofHeadingAbove($link['tree'], $link['part'], $storeId),
            ];
        }
        $missing = array_values(array_intersect($storeIds, $missing));
        $first = in_array($storeId, $missing, true) ? $storeId : $missing[0] ?? $storeId;
        $target = $this->targets[$kind]->of($reference, $first);
        $since = $target['state'] === LinkedTargetInterface::OFF
            ? $this->switched->since($kind, $target['switched'], $first)
            : null;

        return [
            'kind' => $kind,
            'state' => $target['state'],
            'name' => $target['name'],
            'at' => $this->moments->ofMaybe($since),
            'ago' => $since === null ? null : max(0, -$this->days->until($since)),
            'views' => count($missing) === count($storeIds) ? [] : $this->viewNames($missing),
            'kept' => !$this->links->leavesOutUnavailable(),
            'version' => $version,
            'places' => array_values($places),
        ];
    }

    /**
     * What the link at a place among a part's fields names its thing by
     *
     * @param PartInterface $part
     * @param string $place Such as `link` or `over[2].link`
     * @return string
     */
    private function referenceAt(PartInterface $part, string $place): string
    {
        $value = $part->getValues()->toArray();
        foreach (preg_split('/[.\[\]]+/', $place, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $key) {
            $value = is_array($value) ? $value[$key] ?? null : null;
        }
        $id = is_array($value) ? $value['id'] ?? '' : '';

        return is_scalar($id) ? (string)$id : '';
    }

    /**
     * The names of some store views, in the order the shop sorts them
     *
     * @param list<int> $storeIds
     * @return list<string>
     */
    private function viewNames(array $storeIds): array
    {
        return array_column(array_intersect_key($this->stores->all(), array_flip($storeIds)), 'name');
    }
}
