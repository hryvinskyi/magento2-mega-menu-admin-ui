<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Block\Adminhtml\System\Config;

use Hryvinskyi\MegaMenuAdminUi\Model\Settings\PageScope;
use Hryvinskyi\MegaMenuAdminUi\Model\Settings\SwitchedOffReminder;
use Magento\Framework\View\Element\AbstractBlock;
use Magento\Framework\View\Element\Context;

/**
 * The notice at the top of a Stores › Configuration page that the module is switched off in the scope shown;
 * nothing on any other section's page, and nothing while the module is on
 */
class SwitchedOff extends AbstractBlock
{
    /**
     * @param Context $context
     * @param SwitchedOffReminder $reminder
     * @param PageScope $scope
     * @param array<string,mixed> $data
     */
    public function __construct(
        Context $context,
        private readonly SwitchedOffReminder $reminder,
        private readonly PageScope $scope,
        array $data = []
    ) {
        parent::__construct($context, $data);
    }

    /**
     * The notice, or nothing
     *
     * @return string
     */
    protected function _toHtml()
    {
        $request = $this->getRequest();
        $section = $request->getParam('section');
        $sentence = $this->reminder->sentence(
            is_string($section) ? $section : '',
            $this->scope->websiteId($request),
            $this->scope->storeId($request)
        );
        if ($sentence === null) {
            return '';
        }

        return '<div class="messages"><div class="message message-warning warning" role="status"><div>'
            . $this->_escaper->escapeHtml($sentence)
            . '</div></div></div>';
    }
}
