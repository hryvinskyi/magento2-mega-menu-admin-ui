<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Settings;

use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdapterInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ScriptAdaptersInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamilyInterface;
use Magento\Framework\Phrase;

/**
 * The "Theme" row: which family each store view's theme belongs to and which script opens the menu there
 *
 * Store views that share a family and a script are named together in one sentence, in the order of the first of
 * them. The families and scripts are the ones storefront modules registered with the engine; when no module
 * registered a family, the row says only that.
 *
 * @phpstan-type StoreViewGroup array{
 *     names: list<string>, family: ThemeFamilyInterface|null, adapter: ScriptAdapterInterface|null
 * }
 */
class ThemeLine implements StatusLineInterface
{
    private const RECOGNISED = 'recognised';
    private const UNRECOGNISED = 'unrecognised';
    private const OPENED = 'opened';
    private const UNOPENED = 'unopened';

    /**
     * @param ScopeStoreViews $storeViews
     * @param ThemeFamiliesInterface $families
     * @param ScriptAdaptersInterface $adapters
     * @param ListWording $wording
     */
    public function __construct(
        private readonly ScopeStoreViews $storeViews,
        private readonly ThemeFamiliesInterface $families,
        private readonly ScriptAdaptersInterface $adapters,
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
                (string) __(
                    'No storefront module has registered a theme family yet, so no theme is recognised; choose how '
                    . 'the menu is opened below.'
                ),
            ];
        }

        /** @var array<string, StoreViewGroup> $groups */
        $groups = [];
        foreach ($this->storeViews->of($websiteId, $storeId) as $id => $name) {
            $family = $this->families->ofStore($id);
            $adapter = $this->adapters->ofStore($id);
            $key = ($family?->getCode() ?? '') . '/' . ($adapter?->getCode() ?? '');
            $groups[$key] ??= ['names' => [], 'family' => $family, 'adapter' => $adapter];
            $groups[$key]['names'][] = $name;
        }

        $lines = [];
        foreach ($groups as $group) {
            $lines[] = $this->sentence($this->wording->names($group['names']), $group['family'], $group['adapter']);
        }

        return $lines;
    }

    /**
     * The sentence for store views on one family, opened by one script, either of which may be unknown
     *
     * @param string $views
     * @param ThemeFamilyInterface|null $family
     * @param ScriptAdapterInterface|null $adapter
     * @return string
     */
    private function sentence(string $views, ?ThemeFamilyInterface $family, ?ScriptAdapterInterface $adapter): string
    {
        $familyLabel = $family?->getLabel() ?? '';
        $adapterName = $adapter?->getNameInSentence() ?? '';
        /** @var array<string, Phrase> $sentences */
        $sentences = [
            self::RECOGNISED . self::OPENED => __(
                '%1: a %2 theme, opened with %3.',
                $views,
                $familyLabel,
                $adapterName
            ),
            self::RECOGNISED . self::UNOPENED => __(
                '%1: a %2 theme, with no script registered to open the menu; choose how it is opened below.',
                $views,
                $familyLabel
            ),
            self::UNRECOGNISED . self::OPENED => __(
                '%1: a theme the module does not recognise, opened with %2.',
                $views,
                $adapterName
            ),
            self::UNRECOGNISED . self::UNOPENED => __(
                '%1: a theme the module does not recognise; choose how the menu is opened below.',
                $views
            ),
        ];

        $kind = ($family !== null ? self::RECOGNISED : self::UNRECOGNISED)
            . ($adapter !== null ? self::OPENED : self::UNOPENED);

        return (string) $sentences[$kind];
    }
}
