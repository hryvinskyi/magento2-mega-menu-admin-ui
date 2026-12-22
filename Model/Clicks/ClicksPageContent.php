<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Clicks;

use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Clicks\Index;
use Magento\Framework\App\RequestInterface;
use Psr\Log\LoggerInterface;

class ClicksPageContent implements PageContentInterface
{
    /**
     * @param RequestInterface $request
     * @param ClicksDocument $document
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly RequestInterface $request,
        private readonly ClicksDocument $document,
        private readonly LoggerInterface $logger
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
        return [Index::ROUTE, 'hryvinskyi_mega_menu/menus/index', 'hryvinskyi_mega_menu/suggestions/index'];
    }

    /**
     * @inheritDoc
     */
    public function getData(): array
    {
        $days = $this->id('days');
        $device = $this->request->getParam('device');
        try {
            return $this->document->build($this->id('menu'), $this->id('store')) + [
                'days' => in_array($days, [7, 30, 90], true) ? $days : 30,
                'device' => $device === 'phone' || $device === 'wide' ? $device : 'all',
            ];
        } catch (\Exception $error) {
            $this->logger->error('Could not read the menu click report.', ['exception' => $error]);

            return ['failed' => true];
        }
    }

    /**
     * @inheritDoc
     */
    public function getLoadingText(): string
    {
        return (string)__('Loading clicks…');
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string)__('Clicks could not be loaded. Reload the page to try again.');
    }

    /**
     * Keep an invalid selection distinct from the default scope.
     *
     * @param string $name
     * @return int|null Null for an omitted selection, zero for an invalid one
     */
    private function id(string $name): ?int
    {
        $raw = $this->request->getParam($name);
        if ($raw === null) {
            return null;
        }

        return (is_string($raw) || is_int($raw)) && (string)(int)$raw === (string)$raw && (int)$raw > 0
            ? (int)$raw : 0;
    }
}
