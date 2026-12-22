<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\EditorRequest;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Rule\RuleBuilderConfig;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpGetActionInterface;
use Magento\Framework\Controller\Result\Json;

/**
 * Answers what a display rule may say: out, `{"config": {"combineType", "emptyStateMessage", "fields": [{"type",
 * "label", "attribute", "operators": [{"value", "label"}], "valueType", "options", "scalarType"?}]}}` — the
 * expression builder's configuration, one field for each fact of a visit the engine knows
 *
 * Seeing the module is enough to read it. The menu is named in the address like every address of the editor, though
 * the vocabulary is the shop's and not the menu's.
 */
class RuleVocabulary extends Action implements HttpGetActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::VIEW;

    /** The route path an address of this endpoint is built from: the route id, never the front name */
    public const ROUTE = 'hryvinskyi_mega_menu/editor/ruleVocabulary';

    /**
     * @param Context $context
     * @param EditorRequest $requests
     * @param RuleBuilderConfig $vocabulary
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly EditorRequest $requests,
        private readonly RuleBuilderConfig $vocabulary,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Check the address names a menu, and answer the builder's configuration
     *
     * @return Json
     */
    public function execute(): Json
    {
        return $this->answer->answer('mega_menu.editor.rule_vocabulary', function (): array {
            $this->requests->menuId($this->getRequest());

            return $this->vocabulary->config();
        });
    }
}
