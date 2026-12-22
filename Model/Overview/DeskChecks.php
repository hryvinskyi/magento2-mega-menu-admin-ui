<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuAdminUi\Model\Menus\AdminDates;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\StoreViews;
use Hryvinskyi\MegaMenuApi\Api\Data\Check\FindingInterface;
use Magento\Framework\Phrase;

/**
 * What the checks of a menu found, each told as a title and one or two sentences about it
 *
 * A link to a page or a category that is switched off has a row of its own kind, so it is not told here. Neither is
 * an address outside the shop that could not be asked: only one that answered with an error or not at all, or that
 * nobody typed to its end, is wrong.
 *
 * @phpstan-import-type FoundShape from MenuOutlook
 * @phpstan-type RowShape array{title: string, detail: string, version: int|null}
 */
class DeskChecks
{
    private const LINKS = 'switched_off';
    private const LINKS_TOLD_APART = ['cms', 'cat'];
    private const ADDRESSES = 'outside_address';
    private const DEAD = 'dead';
    private const UNFINISHED = 'unfinished';
    private const WRONG_ADDRESSES = [self::DEAD, self::UNFINISHED, 'unreachable'];
    private const TITLES = 'untranslated_titles';

    /**
     * @param StoreViews $stores
     * @param PartNames $names
     * @param AdminDates $dates
     */
    public function __construct(
        private readonly StoreViews $stores,
        private readonly PartNames $names,
        private readonly AdminDates $dates
    ) {
    }

    /**
     * Word the findings, one about several store views once
     *
     * @param list<FoundShape> $found
     * @param int $storeId The store view whose names the menu's items are told by
     * @return list<RowShape>
     */
    public function rows(array $found, int $storeId): array
    {
        $told = [];
        foreach ($found as $one) {
            $finding = $one['finding'];
            if (!$this->isTold($finding)) {
                continue;
            }
            $part = $one['tree']->find((string)$finding->getPartId());
            $name = $part === null ? '' : $this->names->of($one['tree'], $part, $storeId);
            if ($part !== null && $name === '') {
                $name = $this->names->ofItemAbove($one['tree'], $part, $storeId);
            }
            [$title, $detail] = $this->worded($finding, $name);
            $version = $one['campaign']?->getId();
            $key = $version . '|' . $title . '|' . $finding->getPartId();
            $told[$key] ??= [
                'title' => $title, 'detail' => $detail, 'campaign' => $one['campaign']?->getName(), 'views' => [],
                'version' => $version,
            ];
            if ($finding->getStoreId() !== null && $finding->getCode() !== self::TITLES) {
                $told[$key]['views'][] = $this->viewName($finding->getStoreId());
            }
        }
        $rows = [];
        foreach ($told as $row) {
            $rows[] = [
                'title' => $row['title'],
                'detail' => implode(' ', array_filter([
                    $row['campaign'] === null ? '' : (string)__('In %1.', $row['campaign']),
                    $row['views'] === [] ? '' : (string)__('Only in %1.', implode(', ', $row['views'])),
                    $row['detail'],
                ], static fn (string $sentence): bool => $sentence !== '')),
                'version' => $row['version'],
            ];
        }

        return $rows;
    }

    /**
     * Whether a finding has a row here
     *
     * @param FindingInterface $finding
     * @return bool
     */
    private function isTold(FindingInterface $finding): bool
    {
        $facts = $finding->getFacts();

        return !($finding->getCode() === self::LINKS && in_array($facts['kind'] ?? '', self::LINKS_TOLD_APART, true))
            && !($finding->getCode() === self::ADDRESSES
                && !in_array($facts['outcome'] ?? '', self::WRONG_ADDRESSES, true));
    }

    /**
     * What a finding says and why it matters
     *
     * @param FindingInterface $finding
     * @param string $name The part it is about, as the store view calls it
     * @return array{string, string}
     */
    private function worded(FindingInterface $finding, string $name): array
    {
        $facts = $finding->getFacts();
        [$title, $detail] = match ($finding->getCode()) {
            self::TITLES => [
                $this->untranslated((int)($facts['titles'] ?? 0), $this->viewName($finding->getStoreId())),
                __(
                    'They show in %1 there. Category and page names are not counted: those come from the catalogue in each language.',
                    $this->viewName($this->stores->defaultId())
                ),
            ],
            self::ADDRESSES => ($facts['outcome'] ?? '') === self::UNFINISHED ? [
                __('The address of “%1” is not typed yet', $name),
                __('Visitors see the title, and it leads nowhere until you type its address.'),
            ] : [
                $this->address($facts, $name),
                $this->consequence((string)($facts['url'] ?? ''), ($facts['outcome'] ?? '') === self::DEAD),
            ],
            'picture_weight' => [
                $this->weight($facts, $name),
                __('A panel this heavy opens slowly on a phone. Make its pictures smaller, or take some out.'),
            ],
            'picture_without_alt' => [
                __('The banner “%1” has no alternative text', $name),
                __('A screen reader has nothing to read for the picture, and the link around it has no name.'),
            ],
            'without_products' => [
                __('“%1” leads to a category without products', $name),
                __(
                    'It is left out of the menu until something can be bought there. '
                    . 'To keep such links, change “A Link to a Category Without Products” in the settings.'
                ),
            ],
            'keyboard_openers' => [
                __('“%1” has no submenu button', $name),
                __('Check that visitors can open this submenu by keyboard and touch.'),
            ],
            default => [__('Additional menu check'), __('Look at it in the editor, under Checks.')],
        };

        return [(string)$title, (string)$detail];
    }

    /**
     * How many titles a store view shows in the language of the default one
     *
     * @param int $titles
     * @param string $view
     * @return Phrase
     */
    private function untranslated(int $titles, string $view): Phrase
    {
        return $titles === 1
            ? __('%1 title is not translated for %2', $titles, $view)
            : __('%1 titles are not translated for %2', $titles, $view);
    }

    /**
     * How much the pictures of the heaviest panel weigh, and what they are loaded with: the panel, a tab or a page
     *
     * @param array<string,string|int|bool|null> $facts
     * @param string $panel
     * @return Phrase
     */
    private function weight(array $facts, string $panel): Phrase
    {
        $pictures = (int)($facts['pictures'] ?? 0);
        $told = [$pictures, $panel, (int)($facts['kb'] ?? 0)];
        $one = $pictures === 1;

        return match ($facts['per'] ?? '') {
            'tab' => $one
                ? __('The heaviest panel, %2, asks for %1 picture, about %3 KB for each tab', ...$told)
                : __('The heaviest panel, %2, asks for %1 pictures, about %3 KB for each tab', ...$told),
            'page' => $one
                ? __('The heaviest panel, %2, asks for %1 picture, about %3 KB, with every page', ...$told)
                : __('The heaviest panel, %2, asks for %1 pictures, about %3 KB, with every page', ...$told),
            default => $one
                ? __('The heaviest panel, %2, asks for %1 picture, about %3 KB', ...$told)
                : __('The heaviest panel, %2, asks for %1 pictures, about %3 KB', ...$told),
        };
    }

    /**
     * What an address answered, and when
     *
     * @param array<string,string|int|bool|null> $facts
     * @param string $name
     * @return Phrase
     */
    private function address(array $facts, string $name): Phrase
    {
        $checkedAt = (string)($facts['checkedAt'] ?? '');
        if (($facts['outcome'] ?? '') !== self::DEAD || $checkedAt === '') {
            return __('“%1” did not answer', $name);
        }

        return __(
            '“%1” answered %2 on %3 at %4',
            $name,
            $facts['status'] ?? '',
            $this->dates->date($checkedAt),
            $this->dates->time($checkedAt)
        );
    }

    /**
     * What a wrong address means for a visitor; a path of the shop is told apart from an address outside it
     *
     * @param string $url
     * @param bool $answered Whether it answered at all
     * @return Phrase
     */
    private function consequence(string $url, bool $answered): Phrase
    {
        if (!str_starts_with($url, '/')) {
            return __(
                'An address outside the shop is checked once a night and is never hidden by itself. A visitor who clicks it gets an error page.'
            );
        }

        return $answered
            ? __(
                'No page of the shop answers %1. The link is never hidden by itself: a visitor who clicks it gets an '
                    . 'error page.',
                $url
            )
            : __('%1 gave no answer when it was last checked. The link is never hidden by itself.', $url);
    }

    /**
     * The name of a store view
     *
     * @param int|null $storeId
     * @return string
     */
    private function viewName(?int $storeId): string
    {
        return $this->stores->all()[$storeId]['name'] ?? '';
    }
}
