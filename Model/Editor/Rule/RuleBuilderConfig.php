<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule;

use Hryvinskyi\MegaMenuApi\Api\Rule\VisitFactsInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactInterface;
use Magento\Framework\Exception\LocalizedException;

/**
 * The expression builder's configuration for display rules: each fact a rule may ask about a visit is a field of the
 * builder, with the operators the fact allows and the values it is compared with
 *
 * The facts are the engine's, in its order. The values come from the provider kept for the fact's code; a fact no
 * provider is kept for, such as one another module adds, is compared with text the admin types. Each operator is
 * labelled as the admin reads it, and one without a label keeps its code. Each field says whether it is about the
 * page a visitor is on, so the editor knows when who sees a part depends on the page. `keptOperators` names the ones a
 * new condition is not offered, because another says the same: a rule already holding one is still read and shown.
 * The groups of a rule are the engine's own type, and a rule without conditions is explained, because it shows the part
 * to everyone.
 *
 * @phpstan-import-type ValuesShape from RuleValuesInterface
 * @phpstan-import-type OptionShape from RuleValuesInterface
 * @phpstan-type FieldShape array{
 *     type: string,
 *     label: string,
 *     attribute: null,
 *     operators: list<array{value: string, label: string}>,
 *     keptOperators?: non-empty-list<string>,
 *     aboutPage: bool,
 *     valueType: string,
 *     options: list<OptionShape>,
 *     scalarType?: string
 * }
 * @phpstan-type ConfigShape array{
 *     config: array{combineType: string, emptyStateMessage: string, fields: list<FieldShape>}
 * }
 */
class RuleBuilderConfig
{
    private const COMPARED_WITH_TEXT = ['valueType' => 'text', 'options' => []];

    /**
     * @param VisitFactsInterface $facts
     * @param array<string, RuleValuesInterface> $values The fact's code → its values
     * @param array<string, array{code: string, label: string}> $operators Each operator's code and its label
     * @param string $combineType The engine's type of a group of conditions
     * @param array<string, array<array-key, string>> $keptOperators The fact's code → those only a stored rule keeps
     */
    public function __construct(
        private readonly VisitFactsInterface $facts,
        private readonly array $values,
        private readonly array $operators,
        private readonly string $combineType,
        private readonly array $keptOperators = []
    ) {
    }

    /**
     * The builder's configuration
     *
     * @return ConfigShape
     * @throws LocalizedException When the shop's values of a fact cannot be read
     */
    public function config(): array
    {
        $labels = [];
        foreach ($this->operators as $operator) {
            $labels[$operator['code']] = (string)__($operator['label']);
        }

        return ['config' => [
            'combineType' => $this->combineType,
            'emptyStateMessage' => (string)__('No conditions: shown to every visitor, on every page, on every day.'),
            'fields' => array_map(
                fn (VisitFactInterface $fact): array => $this->field($fact, $labels),
                $this->facts->all()
            ),
        ]];
    }

    /**
     * One fact as a field of the builder
     *
     * @param VisitFactInterface $fact
     * @param array<string, string> $labels The label of each operator, by its code
     * @return FieldShape
     * @throws LocalizedException When the shop's values of the fact cannot be read
     */
    private function field(VisitFactInterface $fact, array $labels): array
    {
        $code = $fact->getCode();

        return [
            'type' => $code,
            'label' => $fact->getLabel(),
            'attribute' => null,
            'operators' => array_map(
                static fn (string $operator): array => [
                    'value' => $operator,
                    'label' => $labels[$operator] ?? $operator,
                ],
                $fact->getOperators()
            ),
        ] + $this->kept($fact) + [
            'aboutPage' => $fact->isAboutPage(),
        ] + (isset($this->values[$code]) ? $this->values[$code]->describe() : self::COMPARED_WITH_TEXT);
    }

    /**
     * The operators of a fact that a new condition is not offered, for a fact that has any
     *
     * @param VisitFactInterface $fact
     * @return array{keptOperators?: non-empty-list<string>}
     */
    private function kept(VisitFactInterface $fact): array
    {
        $kept = array_values(array_intersect(
            $fact->getOperators(),
            $this->keptOperators[$fact->getCode()] ?? []
        ));

        return $kept === [] ? [] : ['keptOperators' => $kept];
    }
}
