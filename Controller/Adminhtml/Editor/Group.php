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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\GroupView;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers a category group of the menu its address names, as the screen that edits the group reads it: in,
 * `{"partId", "storeId"}`; out, `{"entries": [{"category", "title", "own", "badge", "leftOut"}]}`
 *
 * Seeing the module is enough to read a group; changing the menu is the save's own permission. The store view is
 * the screen's to name, because the names of the categories, their order and whether each is shown at all are that
 * store view's — a group read for two store views reads differently. The saved draft is what is read, so a change
 * on the screen shows here once it has saved itself.
 */
class Group extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/group';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param GroupView $groups
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly GroupView $groups,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the part and the store view from the body, and answer the group
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.group', function (): array {
            $body = $this->jsonBody->read($this->getRequest());

            return $this->groups->of(
                $this->requests->menuId($this->getRequest()),
                $this->requests->partId($body),
                $this->requests->storeId($body)
            );
        });
    }
}
