<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\MegaMenuApi\Api\Data\Editing\FieldChoiceInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CataloguePageInterface;
use Hryvinskyi\MegaMenuApi\Api\Editing\BlockChoicesInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Hryvinskyi\MegaMenuApi\Api\Version\MenuVersionsInterface;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * The catalogue a screen of the editor chooses from, in one store view: every category, in the order the engine
 * lists them, and every CMS page, as the store view names and addresses them; each category is marked when an item of
 * the menu's draft bar leads to it
 *
 * Categories that are switched off are listed and marked as such, so the screen can say why a link would lead
 * nowhere. An attribute carries the heading a new block of its values starts with, and `categoryLink` is the text the
 * storefront gives a link to a whole category, `%1` standing for the name of the category.
 *
 * @phpstan-type CategoryShape array{
 *     id: int,
 *     parentId: int,
 *     level: int,
 *     name: string,
 *     ownName: bool,
 *     url: string,
 *     products: int,
 *     active: bool,
 *     tabEligible?: bool,
 *     included?: bool,
 *     inBar: bool
 * }
 * @phpstan-type CmsPageShape array{identifier: string, title: string, url: string, active: bool}
 * @phpstan-type CatalogueShape array{
 *     categories: list<CategoryShape>,
 *     pages: list<CmsPageShape>,
 *     blocks: list<array{identifier: string, title: string}>,
 *     attributes: list<array{code: string, label: string, heading: string}>,
 *     categoryLink: string
 * }
 */
class EditorCatalogue
{
    /**
     * @param MenuVersionsInterface $versions
     * @param CatalogueListInterface $catalogues
     * @param BarCategories $barCategories
     * @param BlockChoicesInterface $choices
     * @param StorefrontWords $words
     */
    public function __construct(
        private readonly MenuVersionsInterface $versions,
        private readonly CatalogueListInterface $catalogues,
        private readonly BarCategories $barCategories,
        private readonly BlockChoicesInterface $choices,
        private readonly StorefrontWords $words
    ) {
    }

    /**
     * Get the catalogue of a store view, as the editor of a menu chooses from it
     *
     * @param int $menuId
     * @param int $storeId
     * @return CatalogueShape
     * @throws NoSuchEntityException When no menu has the id
     */
    public function of(int $menuId, int $storeId): array
    {
        $inBar = array_flip($this->barCategories->of($this->versions->draftOf($menuId)->getTree()?->getParts() ?? []));
        $catalogue = $this->catalogues->of($storeId);

        return [
            'categories' => array_map(
                static fn (CatalogueCategoryInterface $category): array => [
                    'id' => $category->getId(),
                    'parentId' => $category->getParentId(),
                    'level' => $category->getLevel(),
                    'name' => $category->getName(),
                    'ownName' => $category->hasOwnName(),
                    'url' => $category->getUrl(),
                    'products' => $category->getProductCount(),
                    'active' => $category->isActive(),
                    ...($category instanceof CatalogueCategoryEligibilityInterface ? [
                        'tabEligible' => $category->isTabEligible(),
                        'included' => $category->isIncluded(),
                    ] : []),
                    'inBar' => isset($inBar[$category->getId()]),
                ],
                $catalogue->getCategories()
            ),
            'pages' => array_map(
                static fn (CataloguePageInterface $page): array => [
                    'identifier' => $page->getIdentifier(),
                    'title' => $page->getTitle(),
                    'url' => $page->getUrl(),
                    'active' => $page->isActive(),
                ],
                $catalogue->getPages()
            ),
            'blocks' => array_map(
                static fn (FieldChoiceInterface $block): array => [
                    'identifier' => $block->getValue(),
                    'title' => $block->getLabel(),
                ],
                $this->choices->cmsBlocks($storeId)
            ),
            'attributes' => array_map(
                static fn (FieldChoiceInterface $attribute): array => [
                    'code' => $attribute->getValue(),
                    'label' => $attribute->getLabel(),
                    'heading' => (string)__('By %1', $attribute->getLabel()),
                ],
                $this->choices->filterAttributes($storeId)
            ),
            'categoryLink' => $this->words->categoryLink($storeId),
        ];
    }
}
