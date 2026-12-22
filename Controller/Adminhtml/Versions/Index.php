<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminUi\Api\Page\IslandInterface;
use Hryvinskyi\AdminUi\Api\Page\IslandPageInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Menus\Index as MenusIndex;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\PageMenu;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Backend\Model\View\Result\ForwardFactory;
use Magento\Backend\Model\View\Result\Page;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\ResultInterface;
use Magento\Framework\Exception\NoSuchEntityException;
use Magento\Framework\View\Result\PageFactory;

/**
 * The Versions page of a menu: every version of it on one timeline, with what each campaign and the draft change,
 * drawn by an island under the module's Versions tab
 *
 * The address names the menu (`menu/<id>`); the tab opens the page without one, for the first of the shop's menus,
 * and a shop without menus is sent to the Menus page to make one. A menu the shop does not have is not found.
 * Seeing the module is enough to open the page; what the admin may change on it the document tells the island.
 */
class Index extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path of this page: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/index';

    /** The menu item the page highlights */
    public const MENU_ID = 'Hryvinskyi_MegaMenuAdminUi::mega_menu';

    /**
     * @param Context $context
     * @param IslandPageInterface $islandPage The page host the page's layout prints the island from
     * @param IslandInterface $island The Versions page's island
     * @param PageFactory $pageFactory
     * @param ForwardFactory $forwardFactory Answers the admin's own not-found page
     * @param PageMenu $pageMenu
     */
    public function __construct(
        Context $context,
        private readonly IslandPageInterface $islandPage,
        private readonly IslandInterface $island,
        private readonly PageFactory $pageFactory,
        private readonly ForwardFactory $forwardFactory,
        private readonly PageMenu $pageMenu
    ) {
        parent::__construct($context);
    }

    /**
     * Find the menu the page is opened for, open the island and render the page under the menu's name
     *
     * @return ResultInterface
     * @throws \Hryvinskyi\AdminUi\Api\Exception\InvalidIslandException When the island cannot be printed
     * @throws \Magento\Framework\Exception\LocalizedException When no form key can be made or a file cannot be
     *     resolved
     */
    public function execute(): ResultInterface
    {
        try {
            $menu = $this->pageMenu->of($this->getRequest());
        } catch (InvalidWizardRequestException | NoSuchEntityException) {
            return $this->forwardFactory->create()->forward('noroute');
        }
        if ($menu === null) {
            return $this->resultRedirectFactory->create()->setPath(MenusIndex::ROUTE);
        }

        $this->islandPage->open($this->island);

        $page = $this->pageFactory->create();
        if (!$page instanceof Page) {
            throw new \LogicException('The admin area renders admin pages.');
        }
        $page->setActiveMenu(self::MENU_ID);
        $page->getConfig()->getTitle()->prepend((string) __('Mega Menu'));
        $page->getConfig()->getTitle()->prepend((string) __('Versions'));
        $page->getConfig()->getTitle()->prepend($menu->getName());

        return $page;
    }
}
