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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\ViewAsAddress;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the address of the draft rendered as one visit: in, `{"storeId", "groupId", "day", "page"}`; out,
 * `{"address"}` — signed by the storefront, or null in a shop in which nothing renders a draft
 *
 * Seeing the module is enough to preview a menu. A customer group the shop does not have, a day the storefront will
 * not sign and a page the menu cannot tell apart are 400, each naming its member.
 */
class PreviewAddress extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/previewAddress';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param ViewAsAddress $addresses
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly ViewAsAddress $addresses,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the visit from the body, and answer its preview's address
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.preview_address', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->addresses->of(
                $this->requests->menuId($request),
                $this->requests->storeId($body),
                $this->requests->groupId($body),
                $this->requests->day($body),
                $this->requests->viewedPage($body)
            );
        });
    }
}
