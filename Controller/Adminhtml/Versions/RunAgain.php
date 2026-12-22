<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionActions;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsRequest;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Copies a campaign of the menu its address names without its dates, to run it again: in, `{"version"}`; out,
 * `{"version", "document"}` — the copy and the Versions page drawn again
 *
 * The copy has no dates and reaches no visitor, so changing menus is enough.
 */
class RunAgain extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/runAgain';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $menus
     * @param VersionsRequest $requests
     * @param VersionActions $actions
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $menus,
        private readonly VersionsRequest $requests,
        private readonly VersionActions $actions,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the campaign, copy it, and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.runAgain', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->actions->runAgain($this->menus->menuId($request), $this->requests->version($body));
        });
    }
}
