<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Suggestions;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Accept;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Bars;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Preview;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Refresh;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Reject;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions\Review;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\ShopTime;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\AuthorizationInterface;

class SuggestionsPageContent implements PageContentInterface
{
    /**
     * @param KeyedAdminUrlInterface $urls
     * @param RequestInterface $request
     * @param MenuRepositoryInterface $menus
     * @param SuggestionsInterface $suggestions
     * @param AuthorizationInterface $authorization
     * @param OpenedReview $opened
     * @param ModelPages $pages
     * @param ShopTime $time
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly RequestInterface $request,
        private readonly MenuRepositoryInterface $menus,
        private readonly SuggestionsInterface $suggestions,
        private readonly AuthorizationInterface $authorization,
        private readonly OpenedReview $opened,
        private readonly ModelPages $pages,
        private readonly ShopTime $time
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getUrls(): array
    {
        return [
            'review' => $this->urls->getUrl(Review::ROUTE),
            'bars' => $this->urls->getUrl(Bars::ROUTE),
            'refresh' => $this->urls->getUrl(Refresh::ROUTE),
            'accept' => $this->urls->getUrl(Accept::ROUTE),
            'reject' => $this->urls->getUrl(Reject::ROUTE),
            'preview' => $this->urls->getUrl(Preview::ROUTE),
        ];
    }

    /**
     * @inheritDoc
     */
    public function getRoutes(): array
    {
        return ['hryvinskyi_mega_menu/editor/index', 'hryvinskyi_mega_menu/menus/index'];
    }

    /**
     * @inheritDoc
     */
    public function getData(): array
    {
        $menus = [];
        foreach ($this->menus->getList() as $menu) {
            $menus[] = [
                'id' => $menu->getId(),
                'name' => $menu->getName(),
                'storeIds' => $this->suggestions->storeIdsOf($menu->getId()),
            ];
        }

        return [
            'menus' => $menus,
            'respond' => $this->authorization->isAllowed(AdminResources::SUGGESTIONS),
            'models' => $this->pages->addresses(),
            'zone' => $this->time->zone(),
        ] + $this->opened->of($this->named('menu'), $this->named('store'));
    }

    /**
     * Read an id the address names
     *
     * @param string $name
     * @return int|null Null when it names none; 0, which nothing has, for a text that is no id
     */
    private function named(string $name): ?int
    {
        $value = $this->request->getParam($name);
        if ($value === null) {
            return null;
        }

        return (is_int($value) || is_string($value)) && (string)(int)$value === (string)$value ? (int)$value : 0;
    }

    /**
     * @inheritDoc
     */
    public function getLoadingText(): string
    {
        return (string)__('Loading suggestions…');
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string)__('Suggestions could not be loaded. Reload the page to try again.');
    }
}
