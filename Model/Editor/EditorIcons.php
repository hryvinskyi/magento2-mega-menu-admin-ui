<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\Icons\Api\Exception\InvalidGlyphDataException;
use Hryvinskyi\Icons\Api\IconCatalogueInterface;
use Hryvinskyi\Icons\Api\IconSetPoolInterface;

/**
 * The icons a person may choose for a part, out of the sets the shop offers, each with what a screen draws it by
 *
 * What every icon of a set is drawn with — its view box and its presentation attributes — stands once beside the
 * icons. A set the shop does not offer is refused, though the shop may hold it.
 *
 * @phpstan-type IconShape array{name: string, paths: non-empty-list<string>}
 * @phpstan-type SetShape array{code: string, found: int}
 * @phpstan-type DrawnShape array{viewBox: string, attributes: array<string, string>, icons: list<IconShape>}
 * @phpstan-type FoundShape array{
 *     viewBox: string,
 *     attributes: array<string, string>,
 *     icons: list<IconShape>,
 *     sets: list<SetShape>
 * }
 */
class EditorIcons
{
    /** The most icons one answer holds */
    private const PAGE = 120;

    /**
     * @param IconCatalogueInterface $catalogue
     * @param IconSetPoolInterface $sets
     */
    public function __construct(
        private readonly IconCatalogueInterface $catalogue,
        private readonly IconSetPoolInterface $sets
    ) {
    }

    /**
     * Find icons of a set by words, a page from where it is asked, with how many icons every set has for those words
     *
     * @param string $set
     * @param string $words Empty for every icon of the set
     * @param int $offset How many found icons come before the page
     * @return FoundShape
     * @throws InvalidWizardRequestException When the shop does not offer the set
     * @throws InvalidGlyphDataException When a set's data cannot be read
     */
    public function find(string $set, string $words, int $offset): array
    {
        $this->refuseUnlessOffered($set);
        $found = [];
        foreach (array_keys($this->catalogue->sets()) as $code) {
            $found[] = ['code' => $code, 'found' => $this->catalogue->search($code, $words, 0, 0)->getTotal()];
        }

        return $this->drawn($set, $this->catalogue->search($set, $words, $offset, self::PAGE)->getNames())
            + ['sets' => $found];
    }

    /**
     * Get one icon of a set
     *
     * @param string $set
     * @param string $name
     * @return DrawnShape With no icon when the set holds none of this name
     * @throws InvalidWizardRequestException When the shop does not offer the set
     * @throws InvalidGlyphDataException When the set's data cannot be read
     */
    public function named(string $set, string $name): array
    {
        $this->refuseUnlessOffered($set);

        return $this->drawn($set, $this->sets->get($set)->hasGlyph($name) ? [$name] : []);
    }

    /**
     * Icons of a set with their drawings
     *
     * @param string $set
     * @param list<string> $names
     * @return DrawnShape
     * @throws InvalidGlyphDataException When the set's data cannot be read
     */
    private function drawn(string $set, array $names): array
    {
        $drawings = $this->sets->get($set);

        return [
            'viewBox' => $drawings->getViewBox(),
            'attributes' => $drawings->getAttributes(),
            'icons' => array_map(
                static fn (string $name): array => ['name' => $name, 'paths' => $drawings->getPaths($name)],
                $names
            ),
        ];
    }

    /**
     * Refuse a set the shop does not offer
     *
     * @param string $set
     * @return void
     * @throws InvalidWizardRequestException
     */
    private function refuseUnlessOffered(string $set): void
    {
        if (!isset($this->catalogue->sets()[$set])) {
            throw new InvalidWizardRequestException('set', sprintf('The shop offers no icon set "%s".', $set));
        }
    }
}
