<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus\Check;

use Hryvinskyi\MegaMenuApi\Api\Data\Check\CheckSubjectInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\ValuesInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ContrastInterface;
use Hryvinskyi\MegaMenuApi\Api\Storefront\ThemeFamiliesInterface;

/**
 * How legible the colours a draft sets are on the grounds they stand on, in every theme family the draft is shown in
 *
 * A top title stands on the bar, what is inside a panel on the panel's ground, and a part with a ground of its own on
 * that one; the title under the pointer has a ground of its own when the part gives it one. There a title keeps its
 * ink unless the part gives it another, and one with no ink of its own takes the more legible of the theme's ink and
 * white. A highlighted title is written in the menu's accent, or in the theme's when the menu chooses none, unless
 * the part colours its title itself.
 *
 * @phpstan-type ReadingsShape array{accent: array<string, float>, own: array<string, float>}
 * @phpstan-type ColoursShape array{ink: string, bar: string, panel: string, soft: string, accent: string}
 */
class ColourReadings
{
    private const HEX = '/^#[0-9a-f]{6}$/i';
    private const WHITE = '#ffffff';
    private const DESIGN = 'ds';
    private const HIGHLIGHT = 'hl';
    private const ACCENT = 'accent';
    private const OWN = 'own';

    /**
     * @param ThemeFamiliesInterface $families
     * @param ContrastInterface $contrast
     */
    public function __construct(
        private readonly ThemeFamiliesInterface $families,
        private readonly ContrastInterface $contrast
    ) {
    }

    /**
     * Get the lowest contrast of each part that sets a colour
     *
     * @param CheckSubjectInterface $subject
     * @return ReadingsShape The part's id → its lowest contrast: of a highlighted title, and of its own colours
     */
    public function of(CheckSubjectInterface $subject): array
    {
        $readings = [self::ACCENT => [], self::OWN => []];
        $content = $subject->getContent();
        foreach ($this->coloursOf($subject->getStoreIds()) as $colours) {
            $colours[self::ACCENT] = $this->colour($content->getDesign()->getAccent()) ?? $colours[self::ACCENT];
            foreach ($content->getTree()->getParts() as $part) {
                $readings = $this->read($readings, $part, $colours, $colours['bar'], $colours['panel']);
            }
        }

        return $readings;
    }

    /**
     * Read a part and every part inside it
     *
     * @param ReadingsShape $readings
     * @param PartInterface $part
     * @param ColoursShape $colours
     * @param string $behind The ground the part stands on
     * @param string|null $panel The ground of the panel a part of the bar opens; null for a part inside one
     * @return ReadingsShape
     */
    private function read(array $readings, PartInterface $part, array $colours, string $behind, ?string $panel): array
    {
        $design = $part->getValues()->child(self::DESIGN);
        $ground = $this->colour($design->text('bg')) ?? $behind;
        $pointed = $this->colour($design->text('bgh'));
        $title = $this->colour($design->text('c'));
        $highlighted = $title === null && $part->getValues()->flag(self::HIGHLIGHT);
        $id = $part->getId();
        if ($highlighted) {
            $readings = $this->keep($readings, self::ACCENT, $id, $colours[self::ACCENT], $ground);
        }
        if ($pointed !== null && $this->colour($design->text('ch')) === null) {
            $readings = $highlighted
                ? $this->keep($readings, self::ACCENT, $id, $colours[self::ACCENT], $pointed)
                : $this->keep(
                    $readings,
                    self::OWN,
                    $id,
                    $title ?? $this->contrast->best($pointed, $colours['ink'], self::WHITE),
                    $pointed
                );
        }
        foreach ($this->inks($design, $ground, $pointed ?? $ground) as [$ink, $surface]) {
            $readings = $this->keep($readings, self::OWN, $id, $ink, $surface);
        }
        $inside = $panel === null ? $ground : $this->colour($design->child('panel')->text('bg')) ?? $panel;
        foreach ($part->getChildren() as $child) {
            $readings = $this->read($readings, $child, $colours, $inside, null);
        }

        return $readings;
    }

    /**
     * The inks a part sets itself, each with the ground it is read on
     *
     * @param ValuesInterface $design
     * @param string $ground
     * @param string $pointed The ground under the pointer
     * @return list<array{string, string}>
     */
    private function inks(ValuesInterface $design, string $ground, string $pointed): array
    {
        $set = [
            [$design->text('c'), $ground],
            [$design->text('ch'), $pointed],
            [$design->child('h')->text('c'), $ground],
            [$design->child('l')->text('c'), $ground],
            [$design->child('l')->text('ch'), $ground],
        ];
        $inks = [];
        foreach ($set as [$text, $surface]) {
            $ink = $this->colour($text);
            if ($ink !== null) {
                $inks[] = [$ink, $surface];
            }
        }

        return $inks;
    }

    /**
     * Keep the contrast of an ink on a ground when it is the lowest of the part
     *
     * @param ReadingsShape $readings
     * @param key-of<ReadingsShape> $kind
     * @param string $partId
     * @param string $ink
     * @param string $ground
     * @return ReadingsShape
     */
    private function keep(array $readings, string $kind, string $partId, string $ink, string $ground): array
    {
        $ratio = $this->contrast->ratio($ink, $ground);
        $readings[$kind][$partId] = min($readings[$kind][$partId] ?? $ratio, $ratio);

        return $readings;
    }

    /**
     * The colours of each theme family the store views have, each family once
     *
     * @param list<int> $storeIds
     * @return array<string, ColoursShape>
     */
    private function coloursOf(array $storeIds): array
    {
        $colours = [];
        foreach ($storeIds as $storeId) {
            $family = $this->families->ofStore($storeId);
            if ($family !== null) {
                $colours[$family->getCode()] = $family->getColours();
            }
        }

        return $colours;
    }

    /**
     * The colour a stored text is; null when it is none
     *
     * @param string $text
     * @return string|null `#rrggbb`
     */
    private function colour(string $text): ?string
    {
        return preg_match(self::HEX, $text) === 1 ? $text : null;
    }
}
