<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\AdminUi\Api\Page\KeyedAdminUrlInterface;
use Hryvinskyi\AdminUi\Api\Page\PageContentInterface;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Index as EditorIndex;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Publish;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\PublishCancel;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Compare;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Day;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\DeleteCampaign;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\EndNow;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Index;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Read;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\RestoreDraft;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Review;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\RunAgain;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\ScheduleCampaign;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\Unschedule;
use Magento\Framework\App\RequestInterface;
use Magento\Framework\Exception\LocalizedException;
use Magento\Framework\Exception\NoSuchEntityException;

/**
 * What the Versions page of a menu prints for its island: the addresses of that menu's version endpoints, the
 * screens it links to — the editor, to open a version, and this page for another menu — and the page's document
 */
class VersionsPageContent implements PageContentInterface
{
    /**
     * @param KeyedAdminUrlInterface $urls
     * @param PageMenu $pageMenu
     * @param RequestInterface $request
     * @param VersionsDocument $document
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly PageMenu $pageMenu,
        private readonly RequestInterface $request,
        private readonly VersionsDocument $document
    ) {
    }

    /**
     * @inheritDoc
     *
     * @throws InvalidWizardRequestException When the page's address names a menu that is no whole number
     * @throws NoSuchEntityException When the page is opened for no menu of the shop
     */
    public function getUrls(): array
    {
        $menu = ['id' => (string)$this->menuId()];

        return [
            'read' => $this->urls->getUrl(Read::ROUTE, $menu),
            'day' => $this->urls->getUrl(Day::ROUTE, $menu),
            'compare' => $this->urls->getUrl(Compare::ROUTE, $menu),
            'scheduleCampaign' => $this->urls->getUrl(ScheduleCampaign::ROUTE, $menu),
            'endNow' => $this->urls->getUrl(EndNow::ROUTE, $menu),
            'unschedule' => $this->urls->getUrl(Unschedule::ROUTE, $menu),
            'runAgain' => $this->urls->getUrl(RunAgain::ROUTE, $menu),
            'deleteCampaign' => $this->urls->getUrl(DeleteCampaign::ROUTE, $menu),
            'restoreDraft' => $this->urls->getUrl(RestoreDraft::ROUTE, $menu),
            'publish' => $this->urls->getUrl(Publish::ROUTE, $menu),
            'publishCancel' => $this->urls->getUrl(PublishCancel::ROUTE, $menu),
            'review' => $this->urls->getUrl(Review::ROUTE, $menu),
        ];
    }

    /**
     * @inheritDoc
     */
    public function getRoutes(): array
    {
        return [EditorIndex::ROUTE, Index::ROUTE];
    }

    /**
     * @inheritDoc
     *
     * @throws InvalidWizardRequestException When the page's address names a menu that is no whole number
     * @throws NoSuchEntityException When the page is opened for no menu of the shop
     * @throws LocalizedException When a version holds nothing the page can show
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
        return (string) __('Loading the versions…');
    }

    /**
     * @inheritDoc
     */
    public function getFailedText(): string
    {
        return (string) __('The versions could not be loaded. Reload the page to try again.');
    }

    /**
     * The menu the page was opened for; the page's controller has refused an address that names none the shop has
     *
     * @return int
     * @throws InvalidWizardRequestException When the address names a menu that is no whole number
     * @throws NoSuchEntityException When the page is opened for no menu of the shop
     */
    private function menuId(): int
    {
        $menu = $this->pageMenu->of($this->request)
            ?? throw new NoSuchEntityException(__('The shop has no menu to show the versions of.'));

        return $menu->getId();
    }
}
