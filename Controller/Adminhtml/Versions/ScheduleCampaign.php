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
 * Gives a campaign of the menu its address names dates, keeping its name and its changes: in, `{"version",
 * "revision", "startsAt", "endsAt", "note"}` — the dates the shop's own time, `2026-11-27T09:30`, and the note kept
 * with it for the list of versions, at most 200 characters, which a body without one leaves as it is; out,
 * `{"version", "document"}` — the campaign as scheduled and the Versions page drawn again
 *
 * A campaign with dates reaches visitors when it runs, so scheduling one is publishing, and takes that right.
 */
class ScheduleCampaign extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::PUBLISH;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/scheduleCampaign';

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
     * Read the campaign and its dates, schedule it, and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.scheduleCampaign', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->actions->schedule(
                $this->menus->menuId($request),
                $this->requests->version($body),
                $this->requests->revision($body),
                $this->requests->scheduledDates($body),
                $this->requests->note($body)
            );
        });
    }
}
