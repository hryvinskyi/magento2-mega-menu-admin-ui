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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\GroupLinks as GroupLinksAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the links a category group of the menu its address names becomes: in, `{"partId", "storeId"}`; out,
 * `{"part": {"k", "values", "kids"}}` — a block of links in the stored form, with no identifier
 *
 * Cutting a group loose from the catalogue is a change to the menu, so an admin who may only look is refused. The
 * change itself happens on the screen and is saved as every other one: nothing here stores anything, and an admin
 * who asks and then leaves the page still has the group. The store view decides which subcategories the group
 * prints, so it is named; what the links hold are references, so every store view keeps its own names.
 */
class GroupLinks extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/groupLinks';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param GroupLinksAnswer $links
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly GroupLinksAnswer $links,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the part and the store view from the body, and answer the links
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.groupLinks', function (): array {
            $body = $this->jsonBody->read($this->getRequest());

            return $this->links->of(
                $this->requests->menuId($this->getRequest()),
                $this->requests->partId($body),
                $this->requests->storeId($body)
            );
        });
    }
}
