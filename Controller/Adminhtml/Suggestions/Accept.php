<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Controller\Adminhtml\Suggestions;

use Hryvinskyi\AdminSetupWizard\Api\Http\JsonBodyInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\AdminResources;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\MenuAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionActions;
use Magento\Backend\App\Action;
use Magento\Backend\App\Action\Context;
use Magento\Framework\App\Action\HttpPostActionInterface;
use Magento\Framework\Controller\Result\Json;

class Accept extends Action implements HttpPostActionInterface
{
    public const ADMIN_RESOURCE = AdminResources::SUGGESTIONS;
    public const ROUTE = 'hryvinskyi_mega_menu/suggestions/accept';

    /**
     * @param Context $context
     * @param JsonBodyInterface $body
     * @param SuggestionActions $suggestions
     * @param MenuAnswer $answer
     */
    public function __construct(
        Context $context,
        private readonly JsonBodyInterface $body,
        private readonly SuggestionActions $suggestions,
        private readonly MenuAnswer $answer
    ) {
        parent::__construct($context);
    }

    /**
     * Accepting an answer also saves a draft.
     *
     * @return bool
     */
    protected function _isAllowed(): bool
    {
        return parent::_isAllowed() && $this->_authorization->isAllowed(AdminResources::MENUS);
    }

    /**
     * @inheritDoc
     */
    public function execute(): Json
    {
        return $this->answer->answer(
            'mega_menu.suggestions.accept',
            fn (): array => $this->suggestions->accept($this->body->read($this->getRequest()))
        );
    }
}
