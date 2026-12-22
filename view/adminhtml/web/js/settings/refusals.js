/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
// @ts-check

/**
 * The settings form tells which fields it did not send: each typed value has a rule with a sentence of its own under
 * the field, and the banner over the page says how many fields need a correction
 *
 * Mounted on the banner. A rule is found by the class a field carries: `mega-menu-time`, `mega-menu-delay`. The form
 * itself is the platform's: it runs the rules when it is sent, marks the fields and opens their fieldsets. The banner
 * goes away with the first change after it, as the number may no longer be right.
 */
define([
    'jquery',
    'Hryvinskyi_MegaMenuAdminUi/js/settings/corrections',
    'jquery/validate'
], function (
    /** @type {import('Hryvinskyi_MegaMenuAdminUi/js/settings/refusals').Library} */ $,
    /** @type {import('Hryvinskyi_MegaMenuAdminUi/js/settings/corrections').Corrections} */ corrections
) {
    'use strict';

    var RULE_PREFIX = 'mega-menu-';

    /**
     * @param {import('Hryvinskyi_MegaMenuAdminUi/js/settings/refusals').Config} config
     * @param {HTMLElement} banner
     */
    return function (config, banner) {
        var text = banner.querySelector('[data-role="sentence"]');

        /**
         * Show a sentence in the banner, or hide the banner without one
         *
         * @param {string} sentence
         */
        function say(sentence) {
            banner.hidden = sentence === '';

            if (text) {
                text.textContent = sentence;
            }
        }

        $.validator.addMethod(RULE_PREFIX + 'time', function (value) {
            return corrections.checks.time(value);
        }, config.messages.time);
        $.validator.addMethod(RULE_PREFIX + 'delay', function (value) {
            return corrections.checks.delay(value);
        }, config.messages.delay);

        $(config.form)
            .on('invalid-form.megaMenuSettings', function (_event, validator) {
                say(corrections.sentence(validator.errorList.map(function (refused) {
                    return refused.element.id;
                }), config.prefix, config.sentences));
            })
            .on('input.megaMenuSettings change.megaMenuSettings', function () {
                say('');
            });
    };
});
