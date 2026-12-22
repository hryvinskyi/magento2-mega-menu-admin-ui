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
use Hryvinskyi\MegaMenuApi\Api\LinkKindInterface;

/**
 * The categories the items of a menu's bar lead to: each reference field of a bar item that leads to a category
 *
 * Only the bar itself counts; a part inside an item's panel is not in the bar, whatever it leads to.
 */
class BarCategories
{
    /**
     * @param KindDescriptionsInterface $kinds
     * @param string $categoryReference The kind of reference that leads to a category
     * @param string $categoryIdField The field of that reference holding the category's id
     */
    public function __construct(
        private readonly KindDescriptionsInterface $kinds,
        private readonly string $categoryReference,
        private readonly string $categoryIdField
    ) {
    }

    /**
     * Get the categories the items of a bar lead to, in their order
     *
     * @param list<PartInterface> $bar
     * @return list<int>
     */
    public function of(array $bar): array
    {
        $references = $this->referenceFields();
        $categories = [];
        foreach ($bar as $item) {
            foreach ($references[$item->getKind()] ?? [] as $name) {
                $link = $item->getValues()->child($name);
                if ($link->text(LinkKindInterface::KIND_FIELD) === $this->categoryReference) {
                    $categories[] = $link->number($this->categoryIdField);
                }
            }
        }

        return $categories;
    }

    /**
     * The names of the reference fields of each kind of part, by its code
     *
     * @return array<string, list<string>>
     */
    private function referenceFields(): array
    {
        $fields = [];
        foreach ($this->kinds->parts() as $kind) {
            $fields[$kind->getCode()] = [];
            foreach ($kind->getFields() as $field) {
                if ($field->getType() === FieldType::Reference) {
                    $fields[$kind->getCode()][] = $field->getName();
                }
            }
        }

        return $fields;
    }
}
