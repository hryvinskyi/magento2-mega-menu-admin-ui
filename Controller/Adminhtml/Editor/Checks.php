<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftChecks;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers the checks of the draft on the screen of the menu its address names: the address names the token the
 * preview kept the draft under (`draft`); out, `{"findings": [{"code", "tone", "partId", "storeId", "facts"}]}` in
 * the order the checks found them
 *
 * A token under which no draft of the menu is kept any more is 410 `{"refused": "expired_draft"}`: the screen keeps
 * the draft again and asks once more. Seeing the module is enough to read the checks, which change nothing.
 */
class Checks extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/checks';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param DraftChecks $checks
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly DraftChecks $checks,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu and the kept draft from the address, run the checks over the draft and answer their findings
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.checks', function (): array {
            $request = $this->getRequest();

            return $this->checks->of($this->requests->menuId($request), $this->requests->draftToken($request));
        });
    }
}
