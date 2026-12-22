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
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\CampaignEdits;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsRequest;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Saves a campaign of the menu its address names from the tree the editor shows it as, new or in place of one of the
 * menu's own. Each save sends name, tree and baseKey. A replacement also sends version and revision.
 * Send preserveSchedule=true without dates to keep the stored instants. Otherwise startsAt and endsAt
 * are both shop times or both absent. An optional note of at most 200 characters is kept with the campaign for the
 * list of versions; without one the campaign keeps its own. The answer carries the saved version.
 *
 * Changing menus opens the endpoint. A campaign with dates before or after the save reaches visitors, so saving one
 * also takes the right to publish, and without it the save is 403 with that reason. A name, a pair of dates or a
 * revision the engine does not take is refused with its own reason.
 */
class SaveCampaign extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::MENUS;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/saveCampaign';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $menus
     * @param VersionsRequest $requests
     * @param CampaignEdits $edits
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $menus,
        private readonly VersionsRequest $requests,
        private readonly CampaignEdits $edits,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and the campaign from the body, save it, and answer the outcome
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.saveCampaign', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->edits->save(
                $this->menus->menuId($request),
                $this->menus->tree($body),
                $this->requests->campaignSave($body)
            );
        });
    }
}
