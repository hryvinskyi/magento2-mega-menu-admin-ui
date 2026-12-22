<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;

/**
 * The "Breakpoints" row: the breakpoints of each store view's theme, by name and smallest width, and the one from
 * which the menu is a bar
 *
 * The names are the theme family's, and the widths the theme's own where it states them. Store views whose themes
 * share a family and its widths are named together, in the order of the first of them, in a sentence of that family;
 * store views whose theme no family matches are named together too. When no module registered a family, the row says
 * only that.
 *
 * @phpstan-type FamilyGroup array{names: list<string>, family: ThemeFamilyInterface|null}
 */
class BreakpointsLine implements StatusLineInterface
{
    /**
     * @param ScopeStoreViews $storeViews
     * @param ThemeFamiliesInterface $families
     * @param ListWording $wording
     */
    public function __construct(
        private readonly ScopeStoreViews $storeViews,
        private readonly ThemeFamiliesInterface $families,
        private readonly ListWording $wording
    ) {
    }

    /**
     * @inheritDoc
     */
    public function lines(?int $websiteId, ?int $storeId): array
    {
        if ($this->families->all() === []) {
            return [
                (string) __('No storefront module has registered a theme family yet, so no breakpoints are known.'),
            ];
        }

        /** @var array<string, FamilyGroup> $groups */
        $groups = [];
        foreach ($this->storeViews->of($websiteId, $storeId) as $id => $name) {
            $family = $this->families->ofStore($id);
            $key = ($family?->getCode() ?? '') . '/' . implode(',', $family?->getBreakpoints() ?? []);
            $groups[$key] ??= ['names' => [], 'family' => $family];
            $groups[$key]['names'][] = $name;
        }

        $lines = [];
        foreach ($groups as $group) {
            $lines[] = $this->sentence($this->wording->names($group['names']), $group['family']);
        }

        return $lines;
    }

    /**
     * The sentence for store views on one family with the same widths, or on themes no family matches
     *
     * @param string $views
     * @param ThemeFamilyInterface|null $family
     * @return string
     */
    private function sentence(string $views, ?ThemeFamilyInterface $family): string
    {
        if ($family === null) {
            return (string) __(
                '%1: a theme the module does not recognise, so it knows no breakpoints there.',
                $views
            );
        }

        return $family->describeBreakpoints($views, $this->wording->breakpoints($family->getBreakpoints()));
    }
}
