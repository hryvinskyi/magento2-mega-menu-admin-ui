<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\BarCategories;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\RuledParts;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsPages;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldType;
use Hryvinskyi\MegaMenuApi\Api\Data\Editing\KindDescriptionInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CataloguePageInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\TreeInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\ValuesInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\VersionInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\KindDescriptionsInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\LinkedThingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\PageTypesInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Hryvinskyi\MegaMenuApi\Api\Rule\RuleTryingInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\UiFormElements\Api\CategoryTreeOptionsProviderInterface;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The pages a "View as" choice can be are the pages a rule of the menu can tell apart
 *
 * The home page comes first, then every type of page that names no particular page, in the order the shop's page
 * types list them; then a page for each category an item of the bar leads to and each category a rule of the draft
 * names, and a page for each CMS page the draft links to and each CMS page a rule names, titled as the store view's
 * catalogue titles it. A category or a CMS page the shop no longer has, or that is switched off, is no page anybody can
 * view, and a rule that does not read names nothing.
 *
 * The draft: the bar item Bags leads to category 12 and holds a rule naming categories 12 and 15 and the CMS page
 * "contact"; Help, an item that leads to an address, holds a rule naming category 99, which the shop does not
 * have, category 16, which is switched off, and the CMS page "about"; a block inside Bags holds a rule that does not
 * read. Somewhere in the draft one link leads to the CMS page "faq", which the store view titles "FAQ", and one to
 * "fair", which is switched off.
 */
class ViewAsPagesTest extends TestCase
{
    private const MENU = 7;
    private const STORE_VIEW = 3;
    private const BAGS_RULE = ['aggregator' => 'all', 'n' => 'bags'];
    private const HELP_RULE = ['aggregator' => 'all', 'n' => 'help'];
    private const BROKEN_RULE = ['aggregator' => 'all', 'n' => 'broken'];

    public function testThePagesAreTheHomePageThePlainTypesThenTheCategoriesAndTheCmsPagesTheMenuNames(): void
    {
        self::assertSame(
            [
                ['home', 'Home page', 'home', null, null],
                ['product', 'Product', 'product', null, null],
                ['search', 'Search results', 'search', null, null],
                ['cart', 'Cart', 'cart', null, null],
                ['cat:12', 'Category: Bags', 'category', 12, null],
                ['cat:15', 'Category: Wallets', 'category', 15, null],
                ['cms:faq', 'CMS page: FAQ', 'cms', null, 'faq'],
                ['cms:contact', 'CMS page: Contact', 'cms', null, 'contact'],
                ['cms:about', 'CMS page: About us', 'cms', null, 'about'],
            ],
            array_map(
                static fn (array $page): array => [
                    $page['value'],
                    $page['label'],
                    $page['visit']['pageType'],
                    $page['visit']['categoryId'],
                    $page['visit']['cmsPage'],
                ],
                $this->pages()->of(self::MENU, self::STORE_VIEW)
            )
        );
    }

    /**
     * @return array<string, array{string, string|null}>
     */
    public static function values(): array
    {
        return [
            'a plain type of page' => ['search', 'Search results'],
            'a category the menu names' => ['cat:15', 'Category: Wallets'],
            'a category the shop does not have' => ['cat:99', null],
            'a CMS page the draft links to' => ['cms:faq', 'CMS page: FAQ'],
            'a category that is switched off' => ['cat:16', null],
            'a CMS page that is switched off' => ['cms:fair', null],
            'a CMS page neither linked to nor named by a rule' => ['cms:terms', null],
            'a type of page that needs a page of its own' => ['category', null],
        ];
    }

    #[DataProvider('values')]
    public function testAValueIsFoundOnlyAmongThePagesOfTheMenu(string $value, ?string $label): void
    {
        self::assertSame($label, $this->pages()->find(self::MENU, self::STORE_VIEW, $value)['label'] ?? null);
    }

    /**
     * The pages of the draft described above
     *
     * @return ViewAsPages
     */
    private function pages(): ViewAsPages
    {
        $bags = $this->part('item', ['k' => 'cat', 'id' => 12], self::BAGS_RULE, [
            $this->part('links', null, self::BROKEN_RULE),
        ]);
        $help = $this->part('item', ['k' => 'url', 'u' => '/help'], self::HELP_RULE);
        $tree = $this->createStub(TreeInterface::class);
        $tree->method('getParts')->willReturn([$bags, $help]);
        $draft = $this->createStub(VersionInterface::class);
        $draft->method('getTree')->willReturn($tree);
        $versions = $this->createStub(MenuVersionsInterface::class);
        $versions->method('draftOf')->willReturnMap([[self::MENU, $draft]]);

        $kinds = $this->createStub(KindDescriptionsInterface::class);
        $kinds->method('parts')->willReturn([
            $this->kind('item', [$this->field('link', FieldType::Reference), $this->field('cond', FieldType::Rule)]),
            $this->kind('links', [$this->field('cond', FieldType::Rule)]),
        ]);

        $named = [
            'bags' => ['category_page' => ['12', '15'], 'cms_page' => ['contact']],
            'help' => ['category_page' => ['99', '16'], 'cms_page' => ['about']],
        ];
        $rules = $this->createStub(RuleTryingInterface::class);
        $rules->method('valuesNamed')->willReturnCallback(
            static function (array $rule, string $fact) use ($named): array {
                $name = $rule['n'] ?? '';
                if (!is_string($name) || !isset($named[$name])) {
                    throw new InvalidRuleException(__('The rule does not read.'), 'conditions[0].type');
                }

                return $named[$name][$fact] ?? [];
            }
        );

        $types = $this->createStub(PageTypesInterface::class);
        $types->method('all')->willReturn([
            'home' => 'Home',
            'product' => 'Product',
            'category' => 'Category',
            'cms' => 'CMS',
            'search' => 'Search results',
            'cart' => 'Cart',
        ]);

        $categories = $this->createStub(CategoryTreeOptionsProviderInterface::class);
        $categories->method('getOptions')->willReturn([
            ['value' => '2', 'label' => 'Default Category', 'level' => 1, 'parent' => ''],
            ['value' => '12', 'label' => 'Bags', 'level' => 2, 'parent' => '2'],
            ['value' => '15', 'label' => 'Wallets', 'level' => 2, 'parent' => '2'],
            ['value' => '16', 'label' => 'Last season', 'level' => 2, 'parent' => '2'],
        ]);
        $catalogueCategories = [];
        foreach ([12 => true, 15 => true, 16 => false] as $id => $active) {
            $category = $this->createStub(CatalogueCategoryInterface::class);
            $category->method('getId')->willReturn($id);
            $category->method('isActive')->willReturn($active);
            $catalogueCategories[] = $category;
        }

        $cataloguePages = [];
        $titles = ['about' => 'About us', 'contact' => 'Contact', 'fair' => 'Fair', 'faq' => 'FAQ', 'terms' => 'Terms'];
        foreach ($titles as $id => $title) {
            $page = $this->createStub(CataloguePageInterface::class);
            $page->method('getIdentifier')->willReturn($id);
            $page->method('getTitle')->willReturn($title);
            $page->method('isActive')->willReturn($id !== 'fair');
            $cataloguePages[] = $page;
        }
        $storeCatalogue = $this->createStub(CatalogueInterface::class);
        $storeCatalogue->method('getPages')->willReturn($cataloguePages);
        $storeCatalogue->method('getCategories')->willReturn($catalogueCategories);
        $catalogue = $this->createStub(CatalogueListInterface::class);
        $catalogue->method('of')->willReturnCallback(
            fn (int $storeId): CatalogueInterface => $storeId === self::STORE_VIEW
                ? $storeCatalogue
                : $this->createStub(CatalogueInterface::class)
        );

        $faq = ['k' => 'cms', 'id' => 'faq'];
        $linked = [];
        foreach ([['k' => 'cat', 'id' => 12], $faq, ['k' => 'cms', 'id' => 'fair']] as $reference) {
            $thing = $this->createStub(LinkedThingInterface::class);
            $thing->method('getReference')->willReturn($reference);
            $linked[] = $thing;
        }
        $things = $this->createStub(LinkedThingsInterface::class);
        $things->method('inDraft')->willReturnCallback(
            static fn (int $menuId, int $storeId): array => $menuId === self::MENU && $storeId === self::STORE_VIEW
                ? $linked
                : []
        );

        return new ViewAsPages(
            $versions,
            new RuledParts($kinds),
            $rules,
            $types,
            $categories,
            $catalogue,
            $things,
            new BarCategories($kinds, 'cat', 'id'),
            'home',
            'category',
            'cms',
            'category_page',
            'cms_page',
            'cms',
            'id'
        );
    }

    /**
     * A part of the draft: its link, its rule and the parts inside it
     *
     * @param string $kind
     * @param array<string, string|int>|null $link
     * @param array<string, string> $rule
     * @param list<PartInterface> $children
     * @return PartInterface
     */
    private function part(string $kind, ?array $link, array $rule, array $children = []): PartInterface
    {
        $linkValues = $this->createStub(ValuesInterface::class);
        $linkValues->method('text')->willReturnCallback(
            static fn (string $key, string $default = ''): string => is_string($link[$key] ?? null)
                ? $link[$key]
                : $default
        );
        $linkValues->method('number')->willReturnCallback(
            static fn (string $key, int $default = 0): int => is_int($link[$key] ?? null) ? $link[$key] : $default
        );
        $stored = ['cond' => $rule] + ($link === null ? [] : ['link' => $link]);
        $values = $this->createStub(ValuesInterface::class);
        $values->method('toArray')->willReturn($stored);
        $values->method('child')->willReturn($linkValues);
        $part = $this->createStub(PartInterface::class);
        $part->method('getKind')->willReturn($kind);
        $part->method('getValues')->willReturn($values);
        $part->method('getChildren')->willReturn($children);

        return $part;
    }

    /**
     * @param string $code
     * @param list<FieldDescriptionInterface> $fields
     * @return KindDescriptionInterface
     */
    private function kind(string $code, array $fields): KindDescriptionInterface
    {
        $kind = $this->createStub(KindDescriptionInterface::class);
        $kind->method('getCode')->willReturn($code);
        $kind->method('getFields')->willReturn($fields);

        return $kind;
    }

    /**
     * @param string $name
     * @param FieldType $type
     * @return FieldDescriptionInterface
     */
    private function field(string $name, FieldType $type): FieldDescriptionInterface
    {
        $field = $this->createStub(FieldDescriptionInterface::class);
        $field->method('getName')->willReturn($name);
        $field->method('getType')->willReturn($type);

        return $field;
    }
}
