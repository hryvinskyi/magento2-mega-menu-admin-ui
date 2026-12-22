<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\MegaMenuAdminUi\Model\Overview\GuestMenu;
use Hryvinskyi\MegaMenuAdminUi\Model\Overview\HeaderState;
use Hryvinskyi\MegaMenuApi\Api\Click\ClickVersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\MenuInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Written\WrittenMenuInterface;
use Hryvinskyi\MegaMenuApi\Api\WrittenMenuLookupInterface;

/**
 * The links a menu has in the store views of a report, each once
 *
 * They are the links of the live version, read where a store view shows the menu as it was written. While no store
 * view does, they are the links of the menu as it was last written, so that what was counted still has its names.
 * A link that several store views have is named as in the first of them.
 *
 * @phpstan-import-type Anchor from MenuMap
 * @phpstan-import-type ReadShape from GuestMenu
 */
class CurrentLinks
{
    /**
     * @param WrittenMenuLookupInterface $written
     * @param GuestMenu $guests
     * @param HeaderState $state
     * @param ClickVersionInterface $winner
     * @param MenuMap $map
     */
    public function __construct(
        private readonly WrittenMenuLookupInterface $written,
        private readonly GuestMenu $guests,
        private readonly HeaderState $state,
        private readonly ClickVersionInterface $winner,
        private readonly MenuMap $map
    ) {
    }

    /**
     * Read the links
     *
     * @param MenuInterface $menu
     * @param list<int> $stores
     * @param \DateTimeImmutable $now
     * @return array{reads: array<int, ReadShape>, links: list<Anchor>} `reads` holds the store views that show the
     *     menu as it was written, each with the menu as it is live there
     */
    public function of(MenuInterface $menu, array $stores, \DateTimeImmutable $now): array
    {
        $written = $reads = [];
        foreach ($stores as $store) {
            $found = $this->written->writtenMenuOf($menu->getId(), $store);
            if ($found === null) {
                continue;
            }
            $written[$store] = $found;
            $read = $this->guests->at($menu, $store, $now->format('Y-m-d H:i:s'));
            if ($read !== null && $this->shows($found, $read)) {
                $reads[$store] = $read;
            }
        }
        $links = [];
        foreach ($reads === [] ? $written : array_intersect_key($written, $reads) as $found) {
            foreach ($this->map->of($found) as $link) {
                $links[$link['top'] . "\0" . $link['link']] ??= $link;
            }
        }

        return ['reads' => $reads, 'links' => array_values($links)];
    }

    /**
     * Require that the written menu is what the schedule wants and what the header serves
     *
     * @param WrittenMenuInterface $written
     * @param ReadShape $read
     * @return bool
     */
    private function shows(WrittenMenuInterface $written, array $read): bool
    {
        return $this->state->live(
            $this->winner,
            $written->getHead(),
            $read['menu']->getHead(),
            $read['version']->getId()
        );
    }
}
