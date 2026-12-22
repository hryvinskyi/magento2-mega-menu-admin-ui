<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\SwitchInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;

/**
 * Where a menu stands, and what a row says about it when that is not simply "live" or "a draft"
 *
 * Publishing a menu is not the same as showing it: another menu can hold its header, it can be placed in no store
 * view, and Mega Menu, or the store view itself, can be switched off where it is placed. A published menu no store
 * view shows is `notShown`; its notes say what was published and what stands in its place. A menu shown in one store
 * view and not in another is `live`, with a note about the other.
 *
 * The page words each note by its code:
 * - `published` (`date`) and `campaign` (`name`, `date`) — what is in effect of a menu nobody is shown;
 * - `shown` (`name`, `stores`) — the menu the header of those store views shows instead; `theme` (`stores`) — the
 *   theme's own menu is there; `off` (`stores`) — Mega Menu is switched off there; `closed` (`stores`) — the store
 *   view itself is disabled; `nowhere` — it is placed in none;
 * - `waitingCampaign` (`name`, `date`), `waitingRegular` (`date`) — a version is in effect and the page still shows
 *   the one before.
 *
 * @phpstan-import-type HeaderShape from StoreHeaders
 * @phpstan-type NoteShape array{code: string, name: string, date: string, stores: list<string>}
 * @phpstan-type StandingShape array{status: string, shownIn: list<int>, notes: list<NoteShape>}
 */
class MenuStanding
{
    /** Never published */
    public const DRAFT = 'draft';

    /** Never live, with a first publication still to come */
    public const SCHEDULED = 'scheduled';

    /** Published, and shown in one store view at least */
    public const LIVE = 'live';

    /** Published, and shown in no store view */
    public const NOT_SHOWN = 'notShown';

    /**
     * @param AdminDates $dates
     */
    public function __construct(private readonly AdminDates $dates)
    {
    }

    /**
     * Tell where a menu stands
     *
     * @param MenuInterface $menu
     * @param VersionInterface|null $live The version in effect; null for a menu never published
     * @param SwitchInterface|null $next The menu's next switch
     * @param array<int,HeaderShape> $headers What the header of each store view shows, keyed by store view
     * @return StandingShape `shownIn`: the store views that show it, in the order the menu names them
     */
    public function of(MenuInterface $menu, ?VersionInterface $live, ?SwitchInterface $next, array $headers): array
    {
        if ($live === null) {
            return ['status' => $next === null ? self::DRAFT : self::SCHEDULED, 'shownIn' => [], 'notes' => []];
        }
        $shownIn = [];
        $instead = [];
        foreach ($menu->getStoreIds() as $storeId) {
            $header = $headers[$storeId] ?? null;
            if ($header === null) {
                continue;
            }
            $note = $this->inPlaceOf($menu, $header);
            if ($note === null) {
                $shownIn[] = $storeId;
                continue;
            }
            $key = $note['code'] . $note['name'];
            $instead[$key] ??= $note;
            $instead[$key]['stores'][] = $header['name'];
        }
        if ($shownIn !== []) {
            return ['status' => self::LIVE, 'shownIn' => $shownIn, 'notes' => array_values($instead)];
        }

        $there = $instead === [] ? [$this->note('nowhere')] : array_values($instead);

        return ['status' => self::NOT_SHOWN, 'shownIn' => [], 'notes' => [$this->inEffect($live), ...$there]];
    }

    /**
     * Whether visitors see a menu from a switch on: the switch is a publication that places it in a store view that
     * is open and has Mega Menu switched on
     *
     * @param SwitchInterface $switch
     * @param array<array-key,HeaderShape> $headers What the header of each store view shows
     * @return bool
     */
    public function isShownFrom(SwitchInterface $switch, array $headers): bool
    {
        $placement = $switch->isStart() ? $switch->getVersion()->getUnappliedPlacement() : null;
        if ($placement === null) {
            return false;
        }
        foreach ($headers as $header) {
            if ($header['active'] && $header['enabled'] && in_array($header['id'], $placement->getStoreIds(), true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Say that a version is in effect and has not reached the page yet
     *
     * @param VersionInterface $live
     * @return NoteShape
     */
    public function waiting(VersionInterface $live): array
    {
        return $live->getKind() === VersionInterface::KIND_CAMPAIGN
            ? $this->note('waitingCampaign', $live->getName(), $this->dates->date((string)$live->getStartsAt()))
            : $this->note('waitingRegular', '', $this->dates->date((string)$live->getLiveFrom()));
    }

    /**
     * What a store view shows in place of a menu; null when it shows the menu
     *
     * @param MenuInterface $menu
     * @param HeaderShape $header
     * @return NoteShape|null
     */
    private function inPlaceOf(MenuInterface $menu, array $header): ?array
    {
        if (!$header['active']) {
            return $this->note('closed');
        }
        if (!$header['enabled']) {
            return $this->note('off');
        }
        if ($menu->getPlace() !== MenuInterface::PLACE_HEADER) {
            return null;
        }
        $shown = $header['menu'];
        if ($shown === null) {
            return $this->note('theme');
        }

        return $shown['id'] === $menu->getId() ? null : $this->note('shown', $shown['name']);
    }

    /**
     * What is in effect of a menu nobody is shown
     *
     * @param VersionInterface $live
     * @return NoteShape
     */
    private function inEffect(VersionInterface $live): array
    {
        return $live->getKind() === VersionInterface::KIND_CAMPAIGN
            ? $this->note('campaign', $live->getName(), $this->dates->date((string)$live->getStartsAt()))
            : $this->note('published', '', $this->dates->date((string)$live->getLiveFrom()));
    }

    /**
     * A note about no store view yet
     *
     * @param string $code
     * @param string $name
     * @param string $date
     * @return NoteShape
     */
    private function note(string $code, string $name = '', string $date = ''): array
    {
        return ['code' => $code, 'name' => $name, 'date' => $date, 'stores' => []];
    }
}
