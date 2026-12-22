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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\WhoSees as WhoSeesTable;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers who sees a part with a display rule: in, `{"rule", "storeId", "page"}`; out, `{"stretches": [{"from",
 * "to"}], "rows": [{"groupId", "name", "shown": [bool]}]}` — each customer group's answer for each stretch of days,
 * from the store view's today, on one page of the menu
 *
 * Seeing the module is enough to ask; the rule is tried, not saved. A rule that does not read is 422 with the place
 * of the fault, and a page the menu cannot tell apart is 400.
 */
class WhoSees extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/whoSees';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param WhoSeesTable $whoSees
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly WhoSeesTable $whoSees,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the rule, the store view and the page from the body, and answer the table
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.who_sees', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->whoSees->table(
                $this->requests->menuId($request),
                $this->requests->rule($body),
                $this->requests->storeId($body),
                $this->requests->viewedPage($body)
            );
        });
    }
}
