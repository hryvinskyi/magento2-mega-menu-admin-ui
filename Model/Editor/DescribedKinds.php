<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\ReferenceDescriptionInterface;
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
 * - the **values a field offers** are a list of their own, each naming the field it belongs to by the same `in` and
 *   its name, in the order the field offers them. They are kept apart from the field so that a value which reads
 *   like a number stays a value rather than becoming the key of an object, which no order can be trusted of.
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
 *     accepts: list<string>
 * }
 * @phpstan-type ChoiceShape array{in: string, field: string, value: string, label: string}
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
 *     choices: list<ChoiceShape>
 * }
 * @phpstan-type SubmenuShape array{
 *     code: string,
 *     label: string,
 *     places: list<string>,
 *     maxDepth: int|null,
 *     requiredFields: list<string>,
 *     placeOfChildren: string|null,
 *     startingChildren: list<string>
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
            fn (KindDescriptionInterface $kind): array => [
                'code' => $kind->getCode(),
                'label' => $kind->getLabel(),
                'icon' => $kind->getIcon(),
                'places' => $this->places($kind->getPlaces()),
                'placeOfChildren' => $kind->getPlaceOfChildren()?->value,
                'submenuField' => $kind->getSubmenuField(),
                'startingValues' => $this->startingValues->plain($kind->getStartingValues()),
                'startingChildren' => $kind->getStartingChildren(),
                'fields' => $this->fields($kind->getFields(), self::OWN),
                'choices' => $this->choices($kind->getFields(), self::OWN),
            ],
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
                'startingChildren' => $submenu->getStartingChildren(),
            ],
            $this->kinds->submenus()
        );
    }

    /**
     * Every kind of reference the shop has
     *
     * @return list<ReferenceShape>
     */
    public function references(): array
    {
        return array_map(
            fn (ReferenceDescriptionInterface $kind): array => [
                'code' => $kind->getCode(),
                'label' => $kind->getLabel(),
                'fields' => $this->fields($kind->getFields(), self::OWN),
                'choices' => $this->choices($kind->getFields(), self::OWN),
            ],
            $this->kinds->references()
        );
    }

    /**
     * The fields standing inside one record, and the fields of every record among them, in their order
     *
     * @param list<FieldDescriptionInterface> $fields
     * @param string $in The record they stand inside; empty for the fields of a kind itself
     * @return list<FieldShape>
     */
    private function fields(array $fields, string $in): array
    {
        $flat = [];
        foreach ($fields as $field) {
            $flat[] = [
                'in' => $in,
                'name' => $field->getName(),
                'label' => $field->getLabel(),
                'group' => $field->getGroup(),
                'type' => $field->getType()->value,
                'required' => $field->isRequired(),
                'maxLength' => $field->getMaxLength(),
                'minimum' => $field->getMinimum(),
                'maximum' => $field->getMaximum(),
                'keyField' => $field->getKeyField(),
                'accepts' => $field->getReferenceKinds(),
            ];
            foreach ($this->fields($field->getFields(), $this->inside($in, $field->getName())) as $inner) {
                $flat[] = $inner;
            }
        }

        return $flat;
    }

    /**
     * The values the fields inside one record offer, and those of every record among them, in their order
     *
     * @param list<FieldDescriptionInterface> $fields
     * @param string $in The record the fields stand inside; empty for the fields of a kind itself
     * @return list<ChoiceShape>
     */
    private function choices(array $fields, string $in): array
    {
        $offered = [];
        foreach ($fields as $field) {
            foreach ($field->getChoices() as $choice) {
                $offered[] = $this->choice($in, $field->getName(), $choice);
            }
            foreach ($this->choices($field->getFields(), $this->inside($in, $field->getName())) as $inner) {
                $offered[] = $inner;
            }
        }

        return $offered;
    }

    /**
     * One value a field offers
     *
     * @param string $in
     * @param string $field
     * @param FieldChoiceInterface $choice
     * @return ChoiceShape
     */
    private function choice(string $in, string $field, FieldChoiceInterface $choice): array
    {
        return ['in' => $in, 'field' => $field, 'value' => $choice->getValue(), 'label' => $choice->getLabel()];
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
