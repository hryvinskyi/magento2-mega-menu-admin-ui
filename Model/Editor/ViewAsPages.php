<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\LinkedThingInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Tree\PartInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\LinkedThingsInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\LinkKindInterface;
use Hryvinskyi\MegaMenuApi\Api\PageTypesInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Hryvinskyi\MegaMenuApi\Api\Rule\RuleTryingInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Hryvinskyi\UiFormElements\Api\CategoryTreeOptionsProviderInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The pages a "View as" choice of a menu can be: the pages a rule of its draft can tell apart
 *
 * The home page comes first; then every type of page that is no particular page, in the order the shop's page types
 * list them; then a page for each category an item of the bar leads to and each category a rule of the draft names;
 * then a page for each CMS page the draft links to in the store view and each CMS page a rule names, titled as that
 * store view's catalogue titles it. A category or a CMS page the store view does not have, or that is switched off, is
 * no page anybody can view, and a rule that does not read names nothing, so none of them is a choice.
 *
 * Each page carries the visit it stands for, so the screen and the endpoints ask about the same visit.
 *
 * @phpstan-type VisitShape array{pageType: string, categoryId: int|null, cmsPage: string|null}
 * @phpstan-type PageShape array{value: string, label: string, visit: VisitShape}
 */
class ViewAsPages
{
    private const CATEGORY_VALUE = 'cat:';
    private const CMS_VALUE = 'cms:';

    /**
     * @param MenuVersionsInterface $versions
     * @param RuledParts $ruledParts
     * @param RuleTryingInterface $rules
     * @param PageTypesInterface $pageTypes
     * @param CategoryTreeOptionsProviderInterface $categories
     * @param CatalogueListInterface $catalogues
     * @param LinkedThingsInterface $linkedThings
     * @param BarCategories $barCategories
     * @param string $homePage The page type of the home page
     * @param string $categoryPage The page type of a category's page
     * @param string $cmsPage The page type of a CMS page
     * @param string $categoryFact The fact a rule names a category's page with
     * @param string $cmsPageFact The fact a rule names a CMS page with
     * @param string $cmsReference The kind of reference that leads to a CMS page
     * @param string $cmsIdField The field of that reference holding the page's identifier
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly RuledParts $ruledParts,
        private readonly RuleTryingInterface $rules,
        private readonly PageTypesInterface $pageTypes,
        private readonly CategoryTreeOptionsProviderInterface $categories,
        private readonly CatalogueListInterface $catalogues,
        private readonly LinkedThingsInterface $linkedThings,
        private readonly BarCategories $barCategories,
        private readonly string $homePage,
        private readonly string $categoryPage,
        private readonly string $cmsPage,
        private readonly string $categoryFact,
        private readonly string $cmsPageFact,
        private readonly string $cmsReference,
        private readonly string $cmsIdField
    ) {
    }

    /**
     * Every page a "View as" choice of a menu can be in a store view, in the order a screen offers them
     *
     * @param int $menuId
     * @param int $storeId
     * @return list<PageShape>
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the store view's catalogue cannot be read
     */
    public function of(int $menuId, int $storeId): array
    {
        $pages = [$this->home()];
        $notPlain = [$this->homePage, $this->categoryPage, $this->cmsPage];
        foreach ($this->pageTypes->all() as $code => $label) {
            if (!in_array((string)$code, $notPlain, true)) {
                $pages[] = $this->page((string)$code, $label, (string)$code, null, null);
            }
        }

        $parts = $this->versions->draftOf($menuId)->getTree()?->getParts() ?? [];
        $named = $this->namedByRules($parts);
        $catalogue = $this->catalogues->of($storeId);
        $shownCategories = [];
        foreach ($catalogue->getCategories() as $category) {
            $shownCategories[$category->getId()] = $category->isActive();
        }
        $categoryNames = array_column($this->categories->getOptions(), 'label', 'value');
        $categoryIds = array_unique([
            ...array_map('strval', $this->barCategories->of($parts)),
            ...$named[$this->categoryFact],
        ]);
        foreach ($categoryIds as $categoryId) {
            if (isset($categoryNames[$categoryId]) && ($shownCategories[(int)$categoryId] ?? false)) {
                $pages[] = $this->page(
                    self::CATEGORY_VALUE . $categoryId,
                    (string)__('Category: %1', $categoryNames[$categoryId]),
                    $this->categoryPage,
                    (int)$categoryId,
                    null
                );
            }
        }
        $cmsTitles = [];
        foreach ($catalogue->getPages() as $cmsPage) {
            if ($cmsPage->isActive()) {
                $cmsTitles[$cmsPage->getIdentifier()] = $cmsPage->getTitle();
            }
        }
        $cmsIdentifiers = array_unique([...$this->linkedCmsPages($menuId, $storeId), ...$named[$this->cmsPageFact]]);
        foreach ($cmsIdentifiers as $identifier) {
            if (isset($cmsTitles[$identifier])) {
                $pages[] = $this->page(
                    self::CMS_VALUE . $identifier,
                    (string)__('CMS page: %1', $cmsTitles[$identifier]),
                    $this->cmsPage,
                    null,
                    $identifier
                );
            }
        }

        return $pages;
    }

    /**
     * The home page: the one page every menu can be viewed on
     *
     * @return PageShape
     */
    public function home(): array
    {
        return $this->page($this->homePage, (string)__('Home page'), $this->homePage, null, null);
    }

    /**
     * The page a choice of a menu names in a store view, or null when it is none of the menu's pages there
     *
     * @param int $menuId
     * @param int $storeId
     * @param string $value
     * @return PageShape|null
     * @throws NoSuchEntityException When no menu has the id
     * @throws LocalizedException When the store view's catalogue cannot be read
     */
    public function find(int $menuId, int $storeId, string $value): ?array
    {
        foreach ($this->of($menuId, $storeId) as $page) {
            if ($page['value'] === $value) {
                return $page;
            }
        }

        return null;
    }

    /**
     * The CMS pages the draft of a menu links to in a store view, in the order it first links to them
     *
     * @param int $menuId
     * @param int $storeId
     * @return list<string> Their identifiers
     * @throws NoSuchEntityException When the menu has no draft
     */
    private function linkedCmsPages(int $menuId, int $storeId): array
    {
        $pages = array_map(
            static fn (LinkedThingInterface $thing): array => $thing->getReference(),
            $this->linkedThings->inDraft($menuId, $storeId)
        );

        return array_values(array_map(
            fn (array $reference): string => (string)$reference[$this->cmsIdField],
            array_filter(
                $pages,
                fn (array $reference): bool => isset($reference[$this->cmsIdField])
                    && ($reference[LinkKindInterface::KIND_FIELD] ?? null) === $this->cmsReference
            )
        ));
    }

    /**
     * The categories and the CMS pages the rules of the parts given and of every part inside them name, in order
     *
     * @param list<PartInterface> $parts
     * @return array<string, list<string>> The fact → the values named
     */
    private function namedByRules(array $parts): array
    {
        $named = [$this->categoryFact => [], $this->cmsPageFact => []];
        foreach ($this->ruledParts->of($parts) as ['rule' => $rule]) {
            try {
                $categories = $this->rules->valuesNamed($rule, $this->categoryFact);
                $cmsPages = $this->rules->valuesNamed($rule, $this->cmsPageFact);
            } catch (InvalidRuleException) {
                continue;
            }
            array_push($named[$this->categoryFact], ...$categories);
            array_push($named[$this->cmsPageFact], ...$cmsPages);
        }

        return $named;
    }

    /**
     * A page to view the menu on, with the visit it is
     *
     * @param string $value
     * @param string $label
     * @param string $pageType
     * @param int|null $categoryId
     * @param string|null $cmsPage
     * @return PageShape
     */
    private function page(string $value, string $label, string $pageType, ?int $categoryId, ?string $cmsPage): array
    {
        return [
            'value' => $value,
            'label' => $label,
            'visit' => ['pageType' => $pageType, 'categoryId' => $categoryId, 'cmsPage' => $cmsPage],
        ];
    }
}
