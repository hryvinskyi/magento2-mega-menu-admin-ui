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
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\AskPublish;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\AskPublishCancel;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\BarParts;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Catalogue;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Checks;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\FilterValues;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Group;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\GroupLinks;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Icon;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Icons;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Load;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Picture;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\PreviewAddress;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\PreviewDraft;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Publish;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\PublishCancel;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\RightNow;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\RuleVocabulary;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Save;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\Search;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor\WhoSees;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\SaveCampaign;
use Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions\ScheduleCampaign;
use Magento\Framework\App\RequestInterface;

/**
 * What the editor's page hands its island besides its wording and the module's frame: the addresses of the
 * endpoints of the menu being edited — reading and saving its draft, making it live or asking for that, searching what
 * the shop has to link to, reading a category group of it or the links it would become, reading what a display rule
 * may say, trying who sees a part with a rule, the address of the draft rendered as one visit, keeping the draft on
 * the screen for the preview, reading the catalogue a screen chooses from, the icons a part may have and the products
 * a block would show today — the address of the menu's Versions page, and the document itself (EditorDocument), so the
 * screen draws without a round trip
 *
 * Every address names that one menu, as the page's own address does, so no request of the screen can reach another
 * menu. Besides the frame's tabs, the page links only to the Versions page of that menu.
 *
 * @phpstan-import-type DocumentShape from EditorDocument
 */
class EditorPageContent implements PageContentInterface
{
    /** The route path of the page listing a menu's versions, and the segment of its address naming the menu */
    private const VERSIONS = 'hryvinskyi_mega_menu/versions/index';
    private const VERSIONS_MENU = 'menu';

    /** @var DocumentShape|null */
    private ?array $prepared = null;

    /**
     * @param KeyedAdminUrlInterface $urls
     * @param EditorRequest $requests
     * @param RequestInterface $request
     * @param EditorDocument $document
     * @param StoreSelection $selection
     */
    public function __construct(
        private readonly KeyedAdminUrlInterface $urls,
        private readonly EditorRequest $requests,
        private readonly RequestInterface $request,
        private readonly EditorDocument $document,
        private readonly StoreSelection $selection
    ) {
    }

    /**
     * Resolve the address for the controller and keep that same document for the island.
     *
     * @return string The menu name for the page title
     * @throws \Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException For malformed ids
     * @throws \Magento\Framework\Exception\NoSuchEntityException When the menu or version cannot be opened
     * @throws \Magento\Framework\Exception\LocalizedException When the document cannot be read
     */
    public function prepare(): string
    {
        $this->prepared = $this->document->build($this->menuId(), $this->requests->versionId($this->request));

        return $this->prepared['menu']['name'];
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
        $version = $this->requests->versionId($this->request);
        // A path parameter would override the query when the editor switches versions.
        $load = $version === null ? $menu : $menu + ['_query' => 'version=' . $version];

        return [
            'load' => $this->urls->getUrl(Load::ROUTE, $load),
            'save' => $this->urls->getUrl(Save::ROUTE, $menu),
            'publish' => $this->urls->getUrl(Publish::ROUTE, $menu),
            'publishCancel' => $this->urls->getUrl(PublishCancel::ROUTE, $menu),
            'askPublish' => $this->urls->getUrl(AskPublish::ROUTE, $menu),
            'askPublishCancel' => $this->urls->getUrl(AskPublishCancel::ROUTE, $menu),
            'saveCampaign' => $this->urls->getUrl(SaveCampaign::ROUTE, $menu),
            'scheduleCampaign' => $this->urls->getUrl(ScheduleCampaign::ROUTE, $menu),
            'search' => $this->urls->getUrl(Search::ROUTE, $menu),
            'group' => $this->urls->getUrl(Group::ROUTE, $menu),
            'groupLinks' => $this->urls->getUrl(GroupLinks::ROUTE, $menu),
            'ruleVocabulary' => $this->urls->getUrl(RuleVocabulary::ROUTE, $menu),
            'whoSees' => $this->urls->getUrl(WhoSees::ROUTE, $menu),
            'previewAddress' => $this->urls->getUrl(PreviewAddress::ROUTE, $menu),
            'picture' => $this->urls->getUrl(Picture::ROUTE, $menu),
            'previewDraft' => $this->urls->getUrl(PreviewDraft::ROUTE, $menu),
            'catalogue' => $this->urls->getUrl(Catalogue::ROUTE, $menu),
            'filterValues' => $this->urls->getUrl(FilterValues::ROUTE, $menu),
            'icons' => $this->urls->getUrl(Icons::ROUTE, $menu),
            'icon' => $this->urls->getUrl(Icon::ROUTE, $menu),
            'rightNow' => $this->urls->getUrl(RightNow::ROUTE, $menu),
            'checks' => $this->urls->getUrl(Checks::ROUTE, $menu),
            'barParts' => $this->urls->getUrl(BarParts::ROUTE, $menu),
            'versions' => $this->urls->getUrl(self::VERSIONS, [self::VERSIONS_MENU => $menu['id']]),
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
     * @return DocumentShape
     */
    public function getData(): array
    {
        $data = $this->prepared ?? throw new \LogicException('The editor has no prepared document.');

        return $data + ['selectedStore' => $this->selection->among($data['menu']['storeIds'])];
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
