<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Overview;

use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Overview\Index;
use Magento\Framework\App\RequestInterface;

class OverviewPageContent implements PageContentInterface
{
    /**
     * @param RequestInterface $request
     * @param OverviewDocument $document
     */
    public function __construct(
        private readonly RequestInterface $request,
        private readonly OverviewDocument $document
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getUrls(): array
    {
        return [];
    }

    /**
     * @inheritDoc
     */
    public function getRoutes(): array
    {
        return [
            Index::ROUTE,
            'hryvinskyi_mega_menu/menus/index',
            'hryvinskyi_mega_menu/editor/index',
            'hryvinskyi_mega_menu/versions/index',
            'hryvinskyi_mega_menu/suggestions/index',
            'hryvinskyi_mega_menu/clicks/index',
        ];
    }

    /**
     * @inheritDoc
     */
    public function getData(): array
    {
        return $this->document->build($this->id('store'), $this->id('menu'));
    }

    /**
     * @inheritDoc
     */
    public function getLoadingText(): string
    {
        return (string)__('Loading the overview…');
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string)__('The overview could not be loaded. Reload the page to try again.');
    }

    /**
     * Distinguish a missing choice from an invalid identifier.
     *
     * @param string $key
     * @return ?int
     */
    private function id(string $key): ?int
    {
        $raw = $this->request->getParam($key);
        if ($raw === null) {
            return null;
        }

        return (is_string($raw) || is_int($raw)) && (string)(int)$raw === (string)$raw && (int)$raw > 0
            ? (int)$raw : 0;
    }
}
