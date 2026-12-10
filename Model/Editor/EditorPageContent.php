<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Editor;

use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Group;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\GroupLinks;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Load;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Publish;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Save;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Search;
use Magento\Framework\App\RequestInterface;

/**
 * What the editor's page hands its island besides its wording and the module's frame: the addresses of the
 * endpoints of the menu being edited — reading and saving its draft, making it live, searching what the shop has
 * to link to, and reading a category group of it or the links it would become — and the document itself
 * (EditorDocument), so the screen draws without a round trip
 *
 * Every address names that one menu, as the page's own address does, so no request of the screen can reach another
 * menu. The page links to no other screen: the module's tabs are part of the frame.
 */
class EditorPageContent implements PageContentInterface
{
    /**
     * @param KeyedAdminUrlInterface $urls
     * @param EditorRequest $requests
     * @param RequestInterface $request
     * @param EditorDocument $document
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly EditorRequest $requests,
        private readonly RequestInterface $request,
        private readonly EditorDocument $document
    ) {
    }

    /**
     * @inheritDoc
     *
     * @throws \Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException When the page's address names
     *     no menu
     */
    public function getUrls(): array
    {
        $menu = ['id' => (string)$this->menuId()];

        return [
            'load' => $this->urls->getUrl(Load::ROUTE, $menu),
            'save' => $this->urls->getUrl(Save::ROUTE, $menu),
            'publish' => $this->urls->getUrl(Publish::ROUTE, $menu),
            'search' => $this->urls->getUrl(Search::ROUTE, $menu),
            'group' => $this->urls->getUrl(Group::ROUTE, $menu),
            'groupLinks' => $this->urls->getUrl(GroupLinks::ROUTE, $menu),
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
     * @throws \Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException When the page's address names
     *     no menu
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu was removed while it was read
     */
    public function getData(): array
    {
        return $this->document->build($this->menuId());
    }

    /**
     * @inheritDoc
     */
    public function getLoadingText(): string
    {
        return (string) __('Loading the menu…');
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string) __('The menu could not be loaded. Reload the page to try again.');
    }

    /**
     * The menu the page was opened for, named in its address
     *
     * @return int
     * @throws \Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException When the address names no
     *     menu; the page's controller has refused such an address before anything is rendered
     */
    private function menuId(): int
    {
        return $this->requests->menuId($this->request);
    }
}
