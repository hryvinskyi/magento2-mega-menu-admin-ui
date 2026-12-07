<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Menus;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Content;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Create;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Delete;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Duplicate;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Export;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\ImportCommit;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\ImportPreview;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Rename;

/**
 * What the Menus page hands its island besides its wording and the module's frame: the addresses of the actions on
 * a menu, of moving menus between shops and of the document, and the document itself (MenusDocument), so the list
 * draws without a round trip
 *
 * The page links to no other screen.
 */
class MenusPageContent implements PageContentInterface
{
    /**
     * @param KeyedAdminUrlInterface $urls
     * @param MenusDocument $document
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly MenusDocument $document
    ) {
    }

    /**
     * @inheritDoc
     */
    public function getUrls(): array
    {
        return [
            'content' => $this->urls->getUrl(Content::ROUTE),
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
     *
     * @throws \Magento\Framework\Exception\NoSuchEntityException When a menu was removed while it was read
     */
    public function getData(): array
    {
        return $this->document->build();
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
    public function getFailedText(): string
    {
        return (string) __('The menus could not be loaded. Reload the page to try again.');
    }
}
