<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Model\Config\Backend;

use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Framework\App\Config\Value;
use Magento\Framework\Exception\ValidatorException;
use Magento\Store\Model\ScopeInterface;

/**
 * A setting whose submitted value is checked again on the server: the scope it is saved in must be one the form offers
 * the field at, and the value one the field takes
 *
 * A refusal starts with the field's label. The page opens again with the stored values and marks no field, so its
 * sentence is what says where the refused value was typed.
 */
abstract class ScopedValue extends Value
{
    private const VISIBILITY = [
        ScopeConfigInterface::SCOPE_TYPE_DEFAULT => 'showInDefault',
        ScopeInterface::SCOPE_WEBSITES => 'showInWebsite',
        ScopeInterface::SCOPE_STORES => 'showInStore',
    ];

    /**
     * Refuse a submitted value the field does not take, or one outside the scopes the form offers
     *
     * @return $this
     * @throws ValidatorException
     */
    public function beforeSave()
    {
        $config = $this->getData('field_config');
        $field = is_array($config) ? $config : [];
        try {
            $this->setValue($this->accepted($field));
        } catch (ValidatorException $refusal) {
            $label = $field['label'] ?? null;
            if (!is_string($label) || $label === '') {
                throw $refusal;
            }
            throw new ValidatorException(__('%1: %2', (string)__($label), $refusal->getMessage()), $refusal);
        }

        return parent::beforeSave();
    }

    /**
     * The submitted value as it is stored
     *
     * @param array<mixed> $field
     * @return string
     * @throws ValidatorException
     */
    private function accepted(array $field): string
    {
        $key = self::VISIBILITY[$this->getScope()] ?? null;
        if ($key === null || empty($field[$key])) {
            throw new ValidatorException(__('This setting cannot be changed in this scope.'));
        }

        return $this->validated($this->getData('value'), $field);
    }

    /**
     * Read the submitted value for this field.
     *
     * @param mixed $value
     * @param array<mixed> $field
     * @return string
     * @throws ValidatorException When the field does not take it
     */
    abstract protected function validated(mixed $value, array $field): string;
}
