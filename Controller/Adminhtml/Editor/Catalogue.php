<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorCatalogue;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the catalogue the editor of the menu its address names chooses from, in the store view the address names:
 * out, `{"categories": [{"id", "parentId", "level", "name", "ownName", "url", "products", "active", "inBar"}],
 * "pages": [{"identifier", "title", "url", "active"}], "blocks": [{"identifier", "title"}],
 * "attributes": [{"code", "label"}]}` — `inBar` when an item of the draft's bar leads to the category
 *
 * Seeing the module is enough to read it.
 */
class Catalogue extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/catalogue';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param EditorCatalogue $catalogue
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly EditorCatalogue $catalogue,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu and the store view from the address and answer the catalogue
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer(
            'mega_menu.editor.catalogue',
            fn (): array => $this->catalogue->of(
                $this->requests->menuId($this->getRequest()),
                $this->requests->storeViewIn($this->getRequest())
            )
        );
    }
}
