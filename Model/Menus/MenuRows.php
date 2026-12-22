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
use Hryvinskyi\MegaMenuApi\Api\ScheduleInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\FirstDraftStateInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Psr\Log\LoggerInterface;

/**
 * One menu's row on the Menus page, from what the engine answers about it: where it stands (MenuStanding), how far
 * its draft is ahead and what of it needs a look, where it is placed, its bar, and its line of facts (MenuLine)
 *
 * The bar and the checks read a menu's whole content. When one of them cannot be read it is null and the reason is
 * logged: the row stays, with every action it offers, and so do the rows of the other menus.
 *
 * `proposal` is where the proposal asked for as a menu's first draft stands (FirstDraftStateInterface).
 *
 * @phpstan-import-type StoreViewShape from StoreViews
 * @phpstan-import-type HeaderShape from StoreHeaders
 * @phpstan-import-type BarShape from MenuBar
 * @phpstan-import-type NoteShape from MenuStanding
 * @phpstan-import-type LineShape from MenuLine
 * @phpstan-import-type WarningsShape from MenuWarnings
 * @phpstan-type RowShape array{
 *     id: int,
 *     name: string,
 *     code: string,
 *     status: string,
 *     changes: int,
 *     checks: WarningsShape|null,
 *     proposal: string,
 *     place: array{code: string, stores: list<StoreViewShape>},
 *     bar: BarShape|null,
 *     line: LineShape,
 *     notes: list<NoteShape>,
 *     may: array{rename: bool, duplicate: bool, delete: bool}
 * }
 */
class MenuRows
{
    /**
     * @param MenuVersionsInterface $versions
     * @param ScheduleInterface $schedule
     * @param MenuStanding $standing
     * @param MenuLine $line
     * @param MenuBar $bar
     * @param MenuWarnings $warnings
     * @param FirstDraftStateInterface $proposals
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly ScheduleInterface $schedule,
        private readonly MenuStanding $standing,
        private readonly MenuLine $line,
        private readonly MenuBar $bar,
        private readonly MenuWarnings $warnings,
        private readonly FirstDraftStateInterface $proposals,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * Get the row of a menu
     *
     * @param MenuInterface $menu
     * @param array<int,StoreViewShape> $stores The shop's store views, keyed by id
     * @param array<int,HeaderShape> $headers What the header of each store view shows, keyed by store view
     * @param int $defaultStoreId
     * @param string $now The instant the page is drawn for, in UTC
     * @param SwitchInterface|null $next The menu's next switch; null when none is coming
     * @param bool $mayChange Whether the admin may change menus
     * @return RowShape
     * @throws NoSuchEntityException When the menu was removed while it was read
     */
    public function row(
        MenuInterface $menu,
        array $stores,
        array $headers,
        int $defaultStoreId,
        string $now,
        ?SwitchInterface $next,
        bool $mayChange
    ): array {
        $id = $menu->getId();
        $live = $this->schedule->liveAt($id, $now);
        $standing = $this->standing->of($menu, $live, $next, $headers);
        $placed = array_values(array_intersect_key($stores, array_flip($menu->getStoreIds())));
        $checks = $this->read(
            $menu,
            'The checks of a menu could not be run.',
            fn (): array => $this->warnings->of($this->versions->draftOf($id), $menu->getStoreIds())
        );
        $bar = $this->read(
            $menu,
            'The bar of a menu could not be read.',
            fn (): array => $this->bar->of($menu, $live, $defaultStoreId, $now, $standing['shownIn'])
        );

        return [
            'id' => $id,
            'name' => $menu->getName(),
            'code' => $menu->getCode(),
            'status' => $standing['status'],
            'changes' => $this->versions->unpublishedChanges($id),
            'checks' => $checks,
            'proposal' => $live === null ? $this->proposals->of($id) : FirstDraftStateInterface::NONE,
            'place' => ['code' => $menu->getPlace(), 'stores' => $placed],
            'bar' => $bar['bar'] ?? null,
            'line' => $this->line->of($menu, $live, $next, $standing['shownIn'] !== [], $placed !== []),
            'notes' => $live !== null && ($bar['waiting'] ?? false)
                ? [...$standing['notes'], $this->standing->waiting($live)]
                : $standing['notes'],
            'may' => ['rename' => $mayChange, 'duplicate' => $mayChange, 'delete' => $mayChange],
        ];
    }

    /**
     * Read a part of a row, or log why it cannot be read
     *
     * @template T of array<string, mixed>
     * @param MenuInterface $menu
     * @param string $failed What the log says
     * @param \Closure():T $part
     * @return T|null Null when it cannot be read
     * @throws NoSuchEntityException When the menu was removed while it was read
     */
    private function read(MenuInterface $menu, string $failed, \Closure $part): ?array
    {
        try {
            return $part();
        } catch (NoSuchEntityException $removed) {
            throw $removed;
        } catch (\Throwable $failure) {
            $this->logger->error($failed, ['menu' => $menu->getId(), 'exception' => $failure]);

            return null;
        }
    }
}
