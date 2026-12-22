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
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DayPreview;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsRequest;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what a guest gets on the home page on one day of the shop of the menu its address names: in, `{"day"}` —
 * `2026-11-27`; out, `{"spans": [{"from", "until", "version", "bar", "kept"}]}` — one part of the day after another,
 * cut where what is live changes, with the hours of the changes and the bar each draws
 *
 * Today is one part, answered for now. Seeing the module is enough to ask, since nothing changes.
 */
class Day extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/day';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $menus
     * @param VersionsRequest $requests
     * @param DayPreview $preview
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $menus,
        private readonly VersionsRequest $requests,
        private readonly DayPreview $preview,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu and the day and answer what each part of the day shows
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.day', function (): array {
            $request = $this->getRequest();

            return $this->preview->of(
                $this->menus->menuId($request),
                $this->requests->day($this->jsonBody->read($request))
            );
        });
    }
}
