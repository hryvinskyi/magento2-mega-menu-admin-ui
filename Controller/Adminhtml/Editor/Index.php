<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminUi\Api\Page\IslandInterface;
use Hryvinskyi\AdminUi\Api\Page\IslandPageInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuApi\Api\MenuRepositoryInterface;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Backend\Model\View\Result\ForwardFactory;
use Magento\Backend\Model\View\Result\Page;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\ResultInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\View\Result\PageFactory;

/**
 * The editor of one menu, the page a row of the Menus page opens: the menu's tree, the part being edited and the
 * storefront's own render of the draft beside them
 *
 * Seeing the module opens the editor. Changing the menu is a permission of its own, which the document says and
 * every endpoint checks again, so a role that may read a menu reads it here and saves nothing.
 *
 * The menu is read before the island is opened: the page's content is built while the page renders, after this
 * action has returned, so an address naming a menu the shop does not have must be refused here to answer the
 * admin's own not-found page rather than a screen that says it could not load.
 */
class Index extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path of this page: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/index';

    /** The menu item the page highlights */
    public const MENU_ID = 'Hryvinskyi_MegaMenuAdminUi::mega_menu';

    /**
     * @param Context $context
     * @param IslandPageInterface $islandPage The page host the page's layout prints the island from
     * @param IslandInterface $island The editor page's island
     * @param PageFactory $pageFactory
     * @param ForwardFactory $forwardFactory Answers the admin's own not-found page
     * @param EditorRequest $requests
     * @param MenuRepositoryInterface $menus
     */
    public function __construct(
        Context $context,
        private readonly IslandPageInterface $islandPage,
        private readonly IslandInterface $island,
        private readonly PageFactory $pageFactory,
        private readonly ForwardFactory $forwardFactory,
        private readonly EditorRequest $requests,
        private readonly MenuRepositoryInterface $menus
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu the address names, open the island and render the page under the menu's name
     *
     * @return ResultInterface
     * @throws \Hryvinskyi\AdminUi\Api\Exception\InvalidIslandException When the island cannot be printed
     * @throws \Magento\Framework\Exception\LocalizedException When no form key can be made or a file cannot be
     *     resolved
     */
    public function execute(): ResultInterface
    {
        try {
            $menu = $this->menus->get($this->requests->menuId($this->getRequest()));
        } catch (InvalidWizardRequestException | NoSuchEntityException) {
            return $this->forwardFactory->create()->forward('noroute');
        }

        $this->islandPage->open($this->island);

        $page = $this->pageFactory->create();
        if (!$page instanceof Page) {
            throw new \LogicException('The admin area renders admin pages.');
        }
        $page->setActiveMenu(self::MENU_ID);
        $page->getConfig()->getTitle()->prepend((string) __('Mega Menu'));
        $page->getConfig()->getTitle()->prepend($menu->getName());

        return $page;
    }
}
