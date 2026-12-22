<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryEligibilityInterface;
use Hryvinskyi\MegaMenuApi\Api\Data\Reference\CatalogueCategoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Reference\CatalogueListInterface;
use Magento\Cms\Api\GetPageByIdentifierInterface;
use Magento\Cms\Helper\Page;
use Magento\Directory\Model\Currency;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Store\Model\Information;
use Magento\Store\Model\ScopeInterface;

/**
 * What a store view shows while no menu is live in it: its own header with the bar the catalogue gives, and the top
 * of its home page
 *
 * @phpstan-type HomeShape array{title: string, heading: string, summary: string}
 * @phpstan-type CategoryShape array{name: string, children: list<string>}
 * @phpstan-type FrontShape array{
 *     id: int,
 *     name: string,
 *     brand: string,
 *     currency: string,
 *     welcome: string,
 *     home: HomeShape,
 *     categories: list<CategoryShape>,
 *     leftOut: int
 * }
 */
class ShopFronts
{
    /** The line above the header, set with the theme */
    private const XML_PATH_WELCOME = 'design/header/welcome';

    /** What separates a page's address from its id where the shop's home page is set */
    private const ID_SEPARATOR = '|';

    /**
     * @param ScopeConfigInterface $config
     * @param GetPageByIdentifierInterface $pages
     * @param CatalogueListInterface $catalogues
     */
    public function __construct(
        private readonly ScopeConfigInterface $config,
        private readonly GetPageByIdentifierInterface $pages,
        private readonly CatalogueListInterface $catalogues
    ) {
    }

    /**
     * Describe the front of a store view
     *
     * @param int $storeId
     * @param string $name The store view's name, which stands for the shop's when it has none
     * @return FrontShape
     */
    public function of(int $storeId, string $name): array
    {
        $brand = $this->setting(Information::XML_PATH_STORE_INFO_NAME, $storeId);

        return [
            'id' => $storeId,
            'name' => $name,
            'brand' => $brand === '' ? $name : $brand,
            'currency' => $this->setting(Currency::XML_PATH_CURRENCY_DEFAULT, $storeId),
            'welcome' => $this->setting(self::XML_PATH_WELCOME, $storeId),
            'home' => $this->home($storeId),
        ] + $this->bar($storeId);
    }

    /**
     * The home page of a store view
     *
     * @param int $storeId
     * @return HomeShape Empty texts when the store view is set to a page it does not have
     */
    private function home(int $storeId): array
    {
        $identifier = explode(self::ID_SEPARATOR, $this->setting(Page::XML_PATH_HOME_PAGE, $storeId))[0];
        try {
            $page = $this->pages->execute($identifier, $storeId);
        } catch (NoSuchEntityException) {
            return ['title' => '', 'heading' => '', 'summary' => ''];
        }

        return [
            'title' => trim((string)$page->getTitle()),
            'heading' => trim((string)$page->getContentHeading()),
            'summary' => trim((string)$page->getMetaDescription()),
        ];
    }

    /**
     * The categories a theme puts in its own bar, each with the ones under it
     *
     * A theme shows a category whether or not anything in it is in stock, and a menu that starts from the catalogue
     * leaves out the ones with nothing to buy: how many of those the bar holds is told beside it.
     *
     * @param int $storeId
     * @return array{categories: list<CategoryShape>, leftOut: int}
     */
    private function bar(int $storeId): array
    {
        $levels = [1 => [], 2 => []];
        foreach ($this->catalogues->of($storeId)->getCategories() as $category) {
            if (isset($levels[$category->getLevel()]) && $this->isShown($category)) {
                $levels[$category->getLevel()][] = $category;
            }
        }
        $bar = [];
        $leftOut = 0;
        foreach ($levels[1] as $top) {
            $children = array_values(array_filter(
                $levels[2],
                static fn (CatalogueCategoryInterface $category): bool => $category->getParentId() === $top->getId()
            ));
            $leftOut += count(array_filter([$top, ...$children], $this->hasNothingToBuy(...)));
            $bar[] = [
                'name' => $top->getName(),
                'children' => array_map(
                    static fn (CatalogueCategoryInterface $category): string => $category->getName(),
                    $children
                ),
            ];
        }

        return ['categories' => $bar, 'leftOut' => $leftOut];
    }

    /**
     * Whether a theme shows the category in its bar
     *
     * @param CatalogueCategoryInterface $category
     * @return bool
     */
    private function isShown(CatalogueCategoryInterface $category): bool
    {
        return $category->isActive()
            && (!$category instanceof CatalogueCategoryEligibilityInterface || $category->isIncluded());
    }

    /**
     * Whether nothing in the category or below it is in stock
     *
     * @param CatalogueCategoryInterface $category
     * @return bool False too when the catalogue cannot tell
     */
    private function hasNothingToBuy(CatalogueCategoryInterface $category): bool
    {
        return $category instanceof CatalogueCategoryEligibilityInterface && !$category->isTabEligible();
    }

    /**
     * A setting of a store view as text
     *
     * @param string $path
     * @param int $storeId
     * @return string
     */
    private function setting(string $path, int $storeId): string
    {
        $value = $this->config->getValue($path, ScopeInterface::SCOPE_STORE, $storeId);

        return is_scalar($value) ? trim((string)$value) : '';
    }
}
