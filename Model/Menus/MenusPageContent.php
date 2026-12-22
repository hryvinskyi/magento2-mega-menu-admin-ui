<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\LoadingRowsInterface;
use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Bars;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Content;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Create;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Delete;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Duplicate;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Export;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\ImportCommit;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\ImportPreview;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Rename;
use Magento\Framework\App\RequestInterface;
use Psr\Log\LoggerInterface;

/**
 * What the Menus page hands its island besides its wording and the module's frame: the addresses of the actions on
 * a menu, of moving menus between shops, of the document and of the drafts' bars it measures, and the document itself
 * (MenusDocument), so the list draws without a round trip
 *
 * A list that cannot be read leaves the page standing: its data is then `{"unavailable": true, "stores": […]}`, the
 * shop's store views with their themes, which the page names while it offers to read the list again.
 *
 * @phpstan-import-type StoreViewShape from StoreViews
 */
class MenusPageContent implements PageContentInterface, LoadingRowsInterface
{
    private const LOADING_ROWS = 2;

    /**
     * @param KeyedAdminUrlInterface $urls
     * @param MenusDocument $document
     * @param StoreViews $storeViews
     * @param RequestInterface $request
     * @param LoggerInterface $logger
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly MenusDocument $document,
        private readonly StoreViews $storeViews,
        private readonly RequestInterface $request,
        private readonly LoggerInterface $logger
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getUrls(): array
    {
        return [
            'content' => $this->urls->getUrl(Content::ROUTE),
            'bars' => $this->urls->getUrl(Bars::ROUTE),
            'create' => $this->urls->getUrl(Create::ROUTE),
            'rename' => $this->urls->getUrl(Rename::ROUTE),
            'duplicate' => $this->urls->getUrl(Duplicate::ROUTE),
            'delete' => $this->urls->getUrl(Delete::ROUTE),
            'export' => $this->urls->getUrl(Export::ROUTE),
            'importPreview' => $this->urls->getUrl(ImportPreview::ROUTE),
            'importCommit' => $this->urls->getUrl(ImportCommit::ROUTE),
        ];
    }

    /**
     * @inheritDoc
     */
    public function getRoutes(): array
    {
        return [];
    }

    /**
     * @inheritDoc
     */
    public function getData(): array
    {
        try {
            $data = $this->document->build();
            $data['create'] = $data['may']['change'] && $this->request->getParam('create') === '1';

            return $data;
        } catch (\Throwable $failure) {
            $this->logger->error('Could not load the menu list.', ['failure' => $failure::class]);

            return ['unavailable' => true, 'stores' => $this->storeViews()];
        }
    }

    /**
     * The shop's store views; none when they cannot be read either
     *
     * @return list<StoreViewShape>
     */
    private function storeViews(): array
    {
        try {
            return array_values($this->storeViews->all());
        } catch (\Throwable $failure) {
            $this->logger->error('Could not read the store views.', ['failure' => $failure::class]);

            return [];
        }
    }

    /**
     * @inheritDoc
     */
    public function getLoadingText(): string
    {
        return (string) __('Loading the menus…');
    }

    /**
     * @inheritDoc
     */
    public function getLoadingRows(): int
    {
        return self::LOADING_ROWS;
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string) __('The menus could not be loaded. Reload the page to try again.');
    }
}
