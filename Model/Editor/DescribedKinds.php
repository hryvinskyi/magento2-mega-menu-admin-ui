<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldConditionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\ReferenceDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\StartingPartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\SubmenuDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Tree\Place;

/**
 * What every kind of part, shape of submenu and kind of reference the shop has says about itself, as plain data a
 * page's document carries
 *
 * A description nests without end: a field may hold a record, whose fields may hold records of their own. A page's
 * document is checked against a shape, and no shape written once can say "and so on", so the nesting is carried
 * flat instead:
 *
 * - the **fields** of a kind are one list, each field saying in `in` the record it stands inside — empty for a
 *   field of the kind itself, `pic` for a field of the record `pic`, `pic.inner` for a field of the record `inner`
 *   of that record — and in `group` the section of the form it stands in. A record nested however deeply has a
 *   place of its own in that one list;
 * - the **values a field offers** are a list of their own, each naming the field it belongs to by its place in that
 *   list (`at`), by the same `in` and by its name, in the order the field offers them. They are kept apart from the
 *   field so that a value which reads like a number stays a value rather than becoming the key of an object, which
 *   no order can be trusted of. The place tells apart two fields of one record that share a name, each shown at
 *   other times;
 * - **when a field shows** is a list of its own too, each entry naming its field by its place: the places of a part
 *   the field shows at (none for every place) and one field of the same record with the values it must hold. A
 *   condition on several fields is one entry for each, all of which must hold; a condition only on places is one
 *   entry without a field. A field with no entry always shows.
 *
 * The parts a submenu starts with nest as well, so they are one list too: each says in `under` the place in that list
 * of the part it stands inside, which always comes before it.
 *
 * A kind of part carries its own Design the same way, beside its fields: `designFields`, `designChoices` and
 * `designShownWhen`, each place counted in the list of its Design fields.
 *
 * A kind that describes itself as nothing is in none of these lists: the editor shows a part of it without a form
 * and keeps every field of it as it found it.
 *
 * @phpstan-import-type PlainValue from StartingValues
 * @phpstan-type FieldShape array{
 *     in: string,
 *     name: string,
 *     label: string,
 *     group: string,
 *     type: string,
 *     required: bool,
 *     maxLength: int|null,
 *     minimum: int|null,
 *     maximum: int|null,
 *     keyField: string|null,
 *     accepts: list<string>,
 *     help?: string,
 *     fallbackField?: string
 * }
 * @phpstan-type ChoiceShape array{at: int, in: string, field: string, value: string, label: string}
 * @phpstan-type ShownWhenShape array{at: int, places: list<string>, field: string|null, values: list<string>}
 * @phpstan-type KindShape array{
 *     code: string,
 *     label: string,
 *     icon: string,
 *     places: list<string>,
 *     placeOfChildren: string|null,
 *     submenuField: string|null,
 *     startingValues: array<string, PlainValue>,
 *     startingChildren: list<string>,
 *     fields: list<FieldShape>,
 *     choices: list<ChoiceShape>,
 *     shownWhen: list<ShownWhenShape>,
 *     designFields: list<FieldShape>,
 *     designChoices: list<ChoiceShape>,
 *     designShownWhen: list<ShownWhenShape>
 * }
 * @phpstan-type StartingPartShape array{
 *     under: int|null,
 *     kind: string,
 *     values: array<string, PlainValue>,
 *     ofItemCategory: bool
 * }
 * @phpstan-type SubmenuShape array{
 *     code: string,
 *     label: string,
 *     places: list<string>,
 *     maxDepth: int|null,
 *     requiredFields: list<string>,
 *     placeOfChildren: string|null,
 *     startingParts: list<StartingPartShape>
 * }
 * @phpstan-type ReferenceShape array{
 *     code: string,
 *     label: string,
 *     fields: list<FieldShape>,
 *     choices: list<ChoiceShape>
 * }
 */
class DescribedKinds
{
    /** Where a field of the kind itself stands: inside no record */
    private const OWN = '';

    /**
     * @param KindDescriptionsInterface $kinds
     * @param StartingValues $startingValues
     */
    public function __construct(
        private readonly KindDescriptionsInterface $kinds,
        private readonly StartingValues $startingValues
    ) {
    }

    /**
     * Every kind of part the shop has
     *
     * @return list<KindShape>
     */
    public function parts(): array
    {
        return array_map(
            function (KindDescriptionInterface $kind): array {
                $fields = $this->flatten($kind->getFields(), self::OWN);
                $design = $this->flatten($kind->getDesignFields(), self::OWN);

                return [
                    'code' => $kind->getCode(),
                    'label' => $kind->getLabel(),
                    'icon' => $kind->getIcon(),
                    'places' => $this->places($kind->getPlaces()),
                    'placeOfChildren' => $kind->getPlaceOfChildren()?->value,
                    'submenuField' => $kind->getSubmenuField(),
                    'startingValues' => $this->startingValues->plain($kind->getStartingValues()),
                    'startingChildren' => $kind->getStartingChildren(),
                    'fields' => $this->fields($fields),
                    'choices' => $this->choices($fields),
                    'shownWhen' => $this->shownWhen($fields),
                    'designFields' => $this->fields($design),
                    'designChoices' => $this->choices($design),
                    'designShownWhen' => $this->shownWhen($design),
                ];
            },
            $this->kinds->parts()
        );
    }

    /**
     * Every shape of submenu an item may open
     *
     * @return list<SubmenuShape>
     */
    public function submenus(): array
    {
        return array_map(
            fn (SubmenuDescriptionInterface $submenu): array => [
                'code' => $submenu->getCode(),
                'label' => $submenu->getLabel(),
                'places' => $this->places($submenu->getPlaces()),
                'maxDepth' => $submenu->getMaxDepth(),
                'requiredFields' => $submenu->getRequiredFields(),
                'placeOfChildren' => $submenu->getPlaceOfChildren()?->value,
                'startingParts' => $this->startingParts($submenu->getStartingParts()),
            ],
            $this->kinds->submenus()
        );
    }

    /**
     * The parts a submenu starts with as one list, each after the part it stands inside
     *
     * @param list<StartingPartInterface> $parts
     * @param int|null $under The place in the list of the part they stand inside; null for the item's own
     * @param int $from The place the first of them takes in the list
     * @return list<StartingPartShape>
     */
    private function startingParts(array $parts, ?int $under = null, int $from = 0): array
    {
        $flat = [];
        foreach ($parts as $part) {
            $at = $from + count($flat);
            $flat = [
                ...$flat,
                [
                    'under' => $under,
                    'kind' => $part->getKind(),
                    'values' => $this->startingValues->plain($part->getValues()),
                    'ofItemCategory' => $part->isOfItemCategory(),
                ],
                ...$this->startingParts($part->getParts(), $at, $at + 1),
            ];
        }

        return $flat;
    }

    /**
     * Every kind of reference the shop has
     *
     * @return list<ReferenceShape>
     */
    public function references(): array
    {
        return array_map(
            function (ReferenceDescriptionInterface $kind): array {
                $fields = $this->flatten($kind->getFields(), self::OWN);

                return [
                    'code' => $kind->getCode(),
                    'label' => $kind->getLabel(),
                    'fields' => $this->fields($fields),
                    'choices' => $this->choices($fields),
                ];
            },
            $this->kinds->references()
        );
    }

    /**
     * The fields standing inside one record, and the fields of every record among them, in their order, each with
     * the record it stands inside
     *
     * @param list<FieldDescriptionInterface> $fields
     * @param string $in The record they stand inside; empty for the fields of a kind itself
     * @return list<array{string, FieldDescriptionInterface}>
     */
    private function flatten(array $fields, string $in): array
    {
        $flat = [];
        foreach ($fields as $field) {
            $flat[] = [$in, $field];
            foreach ($this->flatten($field->getFields(), $this->inside($in, $field->getName())) as $inner) {
                $flat[] = $inner;
            }
        }

        return $flat;
    }

    /**
     * The fields of a flattened list, as a document carries them
     *
     * @param list<array{string, FieldDescriptionInterface}> $flat
     * @return list<FieldShape>
     */
    private function fields(array $flat): array
    {
        return array_map(
            fn (array $placed): array => [
                'in' => $placed[0],
                'name' => $placed[1]->getName(),
                'label' => $placed[1]->getLabel(),
                'group' => $placed[1]->getGroup(),
                'type' => $placed[1]->getType()->value,
                'required' => $placed[1]->isRequired(),
                'maxLength' => $placed[1]->getMaxLength(),
                'minimum' => $placed[1]->getMinimum(),
                'maximum' => $placed[1]->getMaximum(),
                'keyField' => $placed[1]->getKeyField(),
                'accepts' => $placed[1]->getReferenceKinds(),
            ] + $this->optionalText($placed[1]),
            $flat
        );
    }

    /**
     * Only fields that describe a fallback or fixed help carry those members.
     *
     * @param FieldDescriptionInterface $field
     * @return array{fallbackField?: string, help?: string}
     */
    private function optionalText(FieldDescriptionInterface $field): array
    {
        $fallback = $field->getFallbackField();
        $help = $field->getHelp();

        return ($fallback === null ? [] : ['fallbackField' => $fallback])
            + ($help === null ? [] : ['help' => $help]);
    }

    /**
     * The values the fields of a flattened list offer, in their order
     *
     * @param list<array{string, FieldDescriptionInterface}> $flat
     * @return list<ChoiceShape>
     */
    private function choices(array $flat): array
    {
        $offered = [];
        foreach ($flat as $at => [$in, $field]) {
            foreach ($field->getChoices() as $choice) {
                $offered[] = $this->choice($at, $in, $field->getName(), $choice);
            }
        }

        return $offered;
    }

    /**
     * When the fields of a flattened list show, for those that do not always show
     *
     * @param list<array{string, FieldDescriptionInterface}> $flat
     * @return list<ShownWhenShape>
     */
    private function shownWhen(array $flat): array
    {
        $conditions = [];
        foreach ($flat as $at => [, $field]) {
            $condition = $field->getShownWhen();
            if ($condition === null) {
                continue;
            }
            foreach ($this->condition($at, $condition) as $entry) {
                $conditions[] = $entry;
            }
        }

        return $conditions;
    }

    /**
     * One field's condition, as entries all of which must hold
     *
     * @param int $at
     * @param FieldConditionInterface $condition
     * @return list<ShownWhenShape>
     */
    private function condition(int $at, FieldConditionInterface $condition): array
    {
        $places = $this->places($condition->getPlaces());
        $entries = [];
        foreach ($condition->getValues() as $field => $values) {
            $entries[] = ['at' => $at, 'places' => $places, 'field' => (string)$field, 'values' => $values];
        }

        return $entries === [] ? [['at' => $at, 'places' => $places, 'field' => null, 'values' => []]] : $entries;
    }

    /**
     * One value a field offers
     *
     * @param int $at
     * @param string $in
     * @param string $field
     * @param FieldChoiceInterface $choice
     * @return ChoiceShape
     */
    private function choice(int $at, string $in, string $field, FieldChoiceInterface $choice): array
    {
        return [
            'at' => $at,
            'in' => $in,
            'field' => $field,
            'value' => $choice->getValue(),
            'label' => $choice->getLabel(),
        ];
    }

    /**
     * The record a field of the record `$field` stands inside
     *
     * @param string $in
     * @param string $field
     * @return string
     */
    private function inside(string $in, string $field): string
    {
        return $in === self::OWN ? $field : $in . '.' . $field;
    }

    /**
     * The places as a document names them
     *
     * @param list<Place> $places
     * @return list<string>
     */
    private function places(array $places): array
    {
        return array_map(static fn (Place $place): string => $place->value, $places);
    }
}
