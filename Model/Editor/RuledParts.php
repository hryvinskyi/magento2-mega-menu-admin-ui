<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldType;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;

/**
 * The display rules a tree holds, each with the part it decides about
 *
 * Which fields of a part hold a rule is the kind's own description to say.
 *
 * @phpstan-type RuledPart array{partId: string, rule: array<array-key, mixed>}
 */
class RuledParts
{
    /**
     * @param KindDescriptionsInterface $kinds
     */
    public function __construct(private readonly KindDescriptionsInterface $kinds)
    {
    }

    /**
     * Get the rules of the parts given and of every part inside them
     *
     * @param list<PartInterface> $parts
     * @return list<RuledPart> A part's own first, then those of the parts inside it, in the tree's order
     */
    public function of(array $parts): array
    {
        return $this->rulesOf($parts, $this->ruleFields());
    }

    /**
     * The rules of the parts given and of every part inside them
     *
     * @param list<PartInterface> $parts
     * @param array<string,list<string>> $fields The names of the fields of each kind that hold a rule
     * @return list<RuledPart>
     */
    private function rulesOf(array $parts, array $fields): array
    {
        $ruled = [];
        foreach ($parts as $part) {
            $stored = $part->getValues()->toArray();
            foreach ($fields[$part->getKind()] ?? [] as $field) {
                $rule = $stored[$field] ?? null;
                if (is_array($rule)) {
                    $ruled[] = ['partId' => $part->getId(), 'rule' => $rule];
                }
            }
            array_push($ruled, ...$this->rulesOf($part->getChildren(), $fields));
        }

        return $ruled;
    }

    /**
     * The names of the fields of each kind of part that hold a rule
     *
     * @return array<string, list<string>>
     */
    private function ruleFields(): array
    {
        $fields = [];
        foreach ($this->kinds->parts() as $kind) {
            foreach ($kind->getFields() as $field) {
                if ($field->getType() === FieldType::Rule) {
                    $fields[$kind->getCode()][] = $field->getName();
                }
            }
        }

        return $fields;
    }
}
