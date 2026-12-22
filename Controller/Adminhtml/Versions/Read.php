<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsDocument;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the versions of the menu its address names as they are now, as the page is drawn from them
 *
 * A publish answers the version it made and nothing else, so the page reads its document again to show what became of
 * the draft and the version it replaced. Seeing the module is enough to ask, since nothing changes.
 */
class Read extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/read';

    /**
     * @param Context $context
     * @param EditorRequest $menus
     * @param VersionsDocument $document
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $menus,
        private readonly VersionsDocument $document,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu and answer its versions
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.read', fn (): array => [
            'document' => $this->document->build($this->menus->menuId($this->getRequest())),
        ]);
    }
}
