<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Versions;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\DraftReview;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what the stored draft of the menu its address names is checked with before it is published: nothing in;
 * out, `{"module", "page", "draft", "token"}` — the address of the browser module that holds the checks, the editor's
 * addresses, phrases and document, the draft as the editor loads it, and the token the draft is kept under
 *
 * It is asked for by the drawer that publishes, so it takes the right to publish.
 */
class Review extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::PUBLISH;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/versions/review';

    /**
     * @param Context $context
     * @param EditorRequest $menus
     * @param DraftReview $review
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $menus,
        private readonly DraftReview $review,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Read the menu from the address and answer what its draft is checked with
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.versions.review', function (): array {
            return $this->review->of($this->menus->menuId($this->getRequest()));
        });
    }
}
