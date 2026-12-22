<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenEntryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\DraftBarInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\ScheduledMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;

/**
 * The bar of a menu as visitors read it, for its row on the Menus page: the title of each item, in their order
 *
 * A menu a store view shows has the bar written for the first of them. One nobody is shown has the bar it would have:
 * what is due of a published menu, else its draft, in the first store view it is placed in, or in the default one.
 *
 * Reading the list changes nothing: the written menu, what is due and the draft's bar are read without writing
 * anything for the storefront and without throwing any cached page away. The draft's bar is written without the
 * panels under it, which a row does not show.
 *
 * @phpstan-type BarShape list<array{title: string}>
 */
class MenuBar
{
    /**
     * @param WrittenMenuLookupInterface $written
     * @param DraftBarInterface $drafts
     * @param ScheduledMenuInterface $scheduled
     * @param HeaderState $state
     * @param ClickVersionInterface $writtenVersion
     */
    public function __construct(
        private readonly WrittenMenuLookupInterface $written,
        private readonly DraftBarInterface $drafts,
        private readonly ScheduledMenuInterface $scheduled,
        private readonly HeaderState $state,
        private readonly ClickVersionInterface $writtenVersion
    ) {
    }

    /**
     * Get the bar of a menu, and whether a store view still shows the version before the one in effect
     *
     * @param MenuInterface $menu
     * @param VersionInterface|null $live The version in effect; null for a menu never published
     * @param int $defaultStoreId The store view a menu placed in none is shown for
     * @param string $now The instant of the schedule, in UTC
     * @param list<int> $shownIn The store views that show the menu, in the menu's order
     * @return array{bar: BarShape, waiting: bool}
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu was removed while it was read
     */
    public function of(
        MenuInterface $menu,
        ?VersionInterface $live,
        int $defaultStoreId,
        string $now,
        array $shownIn
    ): array {
        $first = $shownIn[0] ?? $menu->getStoreIds()[0] ?? $defaultStoreId;
        if ($live === null) {
            return ['bar' => $this->draft($menu, $first), 'waiting' => false];
        }
        $copies = [];
        foreach ($shownIn as $storeId) {
            $copy = $this->written->writtenMenuOf($menu->getId(), $storeId);
            if ($copy !== null) {
                $copies[$storeId] = $copy;
            }
        }
        if ($copies !== []) {
            return [
                'bar' => $this->titles($copies[array_key_first($copies)]->getEntries()),
                'waiting' => $this->isWaiting($menu, $live, $now, $copies),
            ];
        }
        $due = $this->scheduled->at($menu, $first, $now);

        return [
            'bar' => $due === null ? $this->draft($menu, $first) : $this->titles($due['menu']->getEntries()),
            'waiting' => false,
        ];
    }

    /**
     * Whether a store view was given the version before the one in effect, and reads otherwise than it would now
     *
     * @param MenuInterface $menu
     * @param VersionInterface $live
     * @param string $now
     * @param array<int,WrittenMenuInterface> $copies What each store view was given
     * @return bool
     */
    private function isWaiting(MenuInterface $menu, VersionInterface $live, string $now, array $copies): bool
    {
        foreach ($copies as $storeId => $copy) {
            $head = $copy->getHead();
            if ($this->writtenVersion->current($menu->getId(), $storeId, $head->getRevision()) === $live->getId()) {
                continue;
            }
            $due = $this->scheduled->at($menu, $storeId, $now);
            if ($due !== null && !$this->state->matches($head, $due['menu']->getHead())) {
                return true;
            }
        }

        return false;
    }

    /**
     * The bar of a menu's draft in a store view
     *
     * @param MenuInterface $menu
     * @param int $storeId
     * @return BarShape
     */
    private function draft(MenuInterface $menu, int $storeId): array
    {
        return $this->titles($this->drafts->barOf($menu->getId(), $storeId));
    }

    /**
     * The titles of a bar, in their order
     *
     * @param list<WrittenEntryInterface> $entries
     * @return BarShape
     */
    private function titles(array $entries): array
    {
        return array_map(
            static fn (WrittenEntryInterface $entry): array => ['title' => $entry->getTitle()],
            $entries
        );
    }
}
