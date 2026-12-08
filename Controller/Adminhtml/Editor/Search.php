<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\AddableThings;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what the shop has for a menu to link to: in, `{"words", "storeId", "page"}`; out,
 * `{"matches": [{"kind", "label", "reference", "name", "path"}], "more"}`
 *
 * Seeing the module is enough to look through what a menu may link to; adding something to a menu is the save's own
 * permission. The store view is the screen's to name, because a category's name, its address and whether it is
 * shown at all are that store view's; how many matches a page holds is the server's, so no request reaches the
 * whole catalogue. The things themselves come from a contract of the engine: this module knows nothing of the
 * catalogue or of the CMS pages, and a kind of reference another module brings is searched without this endpoint
 * changing.
 */
class Search extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/search';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param AddableThings $things
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly AddableThings $things,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the words, the store view and the page from the body, and answer what was found
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.search', function (): array {
            $body = $this->jsonBody->read($this->getRequest());

            return $this->things->found(
                $this->requests->words($body),
                $this->requests->storeId($body),
                $this->requests->page($body)
            );
        });
    }
}
