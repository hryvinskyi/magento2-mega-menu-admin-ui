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
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\DraftPublishing;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\VersionsRequest;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Publish the reviewed draft as the signed-in admin. The body requires an integer `revision` and accepts
 * an optional shop-local half hour in `at` (for example `2026-11-27T09:30`) and an optional `note` of at most 200
 * characters, kept with the version for the list of versions. Omitting the time publishes now.
 * The answer carries the new version number, the moment it is live from and any pending publication. A stale revision returns 409.
 *
 * The body carries no tree, because what goes live is the draft the shop has stored and not anything a request
 * could send. Publishing is a rule of its own, so a role may change menus without holding it and hold it without
 * changing menus. A draft that does not differ from the version in effect, and a time that is not after now, are
 * 422 with the reason, which the screen says in its own words.
 */
class Publish extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::PUBLISH;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/publish';

    /**
     * @param Context $context
     * @param JsonBodyInterface $jsonBody
     * @param EditorRequest $requests
     * @param VersionsRequest $versions
     * @param DraftPublishing $publishing
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $jsonBody,
        private readonly EditorRequest $requests,
        private readonly VersionsRequest $versions,
        private readonly DraftPublishing $publishing,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Publish the revision in the body for the menu named in the address
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.publish', function (): array {
            $request = $this->getRequest();
            $body = $this->jsonBody->read($request);

            return $this->publishing->publish(
                $this->requests->menuId($request),
                $this->requests->revision($body),
                $this->versions->note($body) ?? '',
                $this->versions->at($body)
            );
        });
    }
}
