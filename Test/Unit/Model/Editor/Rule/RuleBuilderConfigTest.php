<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor\Rule;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CmsPages;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\CustomerGroups;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\CategoryValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\CmsPageValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\CustomerGroupValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\DateValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\PageTypeValues;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\RuleBuilderConfig;
use Hryvinskyi\MegaMenuApi\Api\PageTypesInterface;
use Hryvinskyi\MegaMenuApi\Api\Rule\VisitFactsInterface;
use Hryvinskyi\MegaMenuApi\Api\VisitFactInterface;
use Hryvinskyi\UiFormElements\Api\CategoryTreeOptionsProviderInterface;
use Magento\Customer\Api\Data\GroupInterface;
use Magento\Customer\Api\GroupManagementInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The expression builder's configuration for display rules: each fact a rule may ask about a visit is a field of
 * the builder, with the operators the fact allows and the values it can be compared with
 *
 * The values come from a provider kept for the fact's code: the shop's customer groups, its types of page, its
 * category tree, its CMS pages, and a date. A fact no provider is kept for — one another module adds — is compared
 * with text the admin types. Each operator is labelled as the admin reads it, and each field says whether it is about
 * the page a visitor is on.
 */
class RuleBuilderConfigTest extends TestCase
{
    /**
     * The operators the facts below allow, as a fact names them
     */
    private const OPERATORS = [
        'customer_group' => ['==', '()'],
        'date' => ['>='],
        'page_type' => ['!='],
        'category_page' => ['==', '!()'],
        'cms_page' => ['=='],
        'weather' => ['=='],
    ];

    /**
     * The facts below that are about the page a visitor is on
     */
    private const ABOUT_PAGE = ['page_type', 'category_page', 'cms_page'];

    /**
     * @return array<string, array{string, array<string, mixed>}>
     */
    public static function facts(): array
    {
        return [
            'the customer group, among the shop\'s groups' => [
                'customer_group',
                [
                    'type' => 'customer_group',
                    'label' => 'Customer group label',
                    'attribute' => null,
                    'operators' => [
                        ['value' => '==', 'label' => 'is'],
                        ['value' => '()', 'label' => 'is one of'],
                    ],
                    'aboutPage' => false,
                    'valueType' => 'select',
                    'options' => [['value' => '0', 'label' => 'Not logged in'], ['value' => '2', 'label' => 'Wholesale']],
                ],
            ],
            'the date, a day of the calendar' => [
                'date',
                [
                    'type' => 'date',
                    'label' => 'Date label',
                    'attribute' => null,
                    'operators' => [['value' => '>=', 'label' => 'is on or after']],
                    'aboutPage' => false,
                    'valueType' => 'scalar',
                    'options' => [],
                    'scalarType' => 'date',
                ],
            ],
            'the type of page, among the shop\'s types' => [
                'page_type',
                [
                    'type' => 'page_type',
                    'label' => 'Page type label',
                    'attribute' => null,
                    'operators' => [['value' => '!=', 'label' => 'is not']],
                    'aboutPage' => true,
                    'valueType' => 'select',
                    'options' => [['value' => 'home', 'label' => 'Home'], ['value' => 'cart', 'label' => 'Cart']],
                ],
            ],
            'the category page, from the category tree, an operator kept for stored rules' => [
                'category_page',
                [
                    'type' => 'category_page',
                    'label' => 'Category page label',
                    'attribute' => null,
                    'operators' => [
                        ['value' => '==', 'label' => 'is'],
                        ['value' => '!()', 'label' => 'is not one of'],
                    ],
                    'keptOperators' => ['=='],
                    'aboutPage' => true,
                    'valueType' => 'select',
                    'options' => [
                        ['value' => '2', 'label' => 'Default Category', 'level' => 1, 'parent' => ''],
                        ['value' => '12', 'label' => 'Bags', 'level' => 2, 'parent' => '2'],
                    ],
                ],
            ],
            'the CMS page, among the shop\'s pages' => [
                'cms_page',
                [
                    'type' => 'cms_page',
                    'label' => 'Cms page label',
                    'attribute' => null,
                    'operators' => [['value' => '==', 'label' => 'is']],
                    'aboutPage' => true,
                    'valueType' => 'select',
                    'options' => [['value' => 'contact', 'label' => 'Contact']],
                ],
            ],
            'a fact no provider is kept for, compared with text' => [
                'weather',
                [
                    'type' => 'weather',
                    'label' => 'Weather label',
                    'attribute' => null,
                    'operators' => [['value' => '==', 'label' => 'is']],
                    'aboutPage' => false,
                    'valueType' => 'text',
                    'options' => [],
                ],
            ],
        ];
    }

    /**
     * @param array<string, mixed> $descriptor
     */
    #[DataProvider('facts')]
    public function testEachFactIsAFieldWithItsOperatorsAndTheValuesItIsComparedWith(
        string $fact,
        array $descriptor
    ): void {
        $fields = $this->builder()->config()['config']['fields'];
        $byType = array_column($fields, null, 'type');

        self::assertSame($descriptor, $byType[$fact] ?? null);
    }

    public function testTheFieldsComeInTheOrderOfTheFactsUnderTheEnginesGroupTypeAndTheEmptyRuleSaysWhoSeesIt(): void
    {
        $config = $this->builder()->config()['config'];

        self::assertSame(
            [
                'mega_menu/combine',
                'No conditions: shown to every visitor, on every page, on every day.',
                array_keys(self::OPERATORS),
            ],
            [$config['combineType'], $config['emptyStateMessage'], array_column($config['fields'], 'type')]
        );
    }

    /**
     * The builder's configuration over the facts above, with a provider for each fact but the weather
     *
     * @return RuleBuilderConfig
     */
    private function builder(): RuleBuilderConfig
    {
        $facts = [];
        foreach (self::OPERATORS as $code => $operators) {
            $fact = $this->createStub(VisitFactInterface::class);
            $fact->method('getCode')->willReturn($code);
            $fact->method('getLabel')->willReturn(ucfirst(str_replace('_', ' ', $code)) . ' label');
            $fact->method('getOperators')->willReturn($operators);
            $fact->method('isAboutPage')->willReturn(in_array($code, self::ABOUT_PAGE, true));
            $facts[] = $fact;
        }
        $vocabulary = $this->createStub(VisitFactsInterface::class);
        $vocabulary->method('all')->willReturn($facts);

        $types = $this->createStub(PageTypesInterface::class);
        $types->method('all')->willReturn(['home' => 'Home', 'cart' => 'Cart']);
        $tree = $this->createStub(CategoryTreeOptionsProviderInterface::class);
        $tree->method('getOptions')->willReturn([
            ['value' => '2', 'label' => 'Default Category', 'level' => 1, 'parent' => ''],
            ['value' => '12', 'label' => 'Bags', 'level' => 2, 'parent' => '2'],
        ]);
        $pages = $this->createStub(CmsPages::class);
        $pages->method('all')->willReturn([['value' => 'contact', 'label' => 'Contact']]);

        return new RuleBuilderConfig(
            $vocabulary,
            [
                'customer_group' => new CustomerGroupValues(new CustomerGroups($this->customerGroups())),
                'date' => new DateValues(),
                'page_type' => new PageTypeValues($types),
                'category_page' => new CategoryValues($tree),
                'cms_page' => new CmsPageValues($pages),
            ],
            [
                'is' => ['code' => '==', 'label' => 'is'],
                'isNot' => ['code' => '!=', 'label' => 'is not'],
                'isOneOf' => ['code' => '()', 'label' => 'is one of'],
                'isNotOneOf' => ['code' => '!()', 'label' => 'is not one of'],
                'onOrAfter' => ['code' => '>=', 'label' => 'is on or after'],
            ],
            'mega_menu/combine',
            ['category_page' => ['is' => '==', 'isNot' => '!=']]
        );
    }

    /**
     * The shop's customer groups: guests and Wholesale
     *
     * @return GroupManagementInterface
     */
    private function customerGroups(): GroupManagementInterface
    {
        $group = function (int $id, string $code): GroupInterface {
            $group = $this->createStub(GroupInterface::class);
            $group->method('getId')->willReturn($id);
            $group->method('getCode')->willReturn($code);

            return $group;
        };
        $groups = $this->createStub(GroupManagementInterface::class);
        $groups->method('getNotLoggedInGroup')->willReturn($group(0, 'NOT LOGGED IN'));
        $groups->method('getLoggedInGroups')->willReturn([$group(2, 'Wholesale')]);

        return $groups;
    }
}
