/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */
// @ts-check

/**
 * What the settings page checks before it is sent: the two values a person types, each as the server checks it again,
 * and the sentence for a number of refused fields
 *
 * No wording is here: the page gives the sentences.
 */
define([], function () {
    'use strict';

    var TIME = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/,
        WHOLE = /^[0-9]+$/,
        LONGEST_DELAY_MS = 1000;

    /** @type {import('Hryvinskyi_MegaMenuAdminUi/js/settings/corrections').Corrections} */
    var module = {
        checks: Object.freeze({
            /**
             * Whether a text is hours and minutes on the 24-hour clock, two digits each
             *
             * @param {string} value
             * @returns {boolean}
             */
            time: function (value) {
                return TIME.test(value);
            },

            /**
             * Whether a text is a whole number of milliseconds up to a second, spaces around it aside
             *
             * @param {string} value
             * @returns {boolean}
             */
            delay: function (value) {
                var digits = value.trim();

                return WHOLE.test(digits) && Number(digits) <= LONGEST_DELAY_MS;
            }
        }),

        /**
         * The sentence for the refused fields whose ids start with a prefix, or an empty text when there are none
         *
         * @param {readonly string[]} refused The ids of the refused fields
         * @param {string} prefix
         * @param {readonly string[]} sentences The sentence for one field, for two, and so on
         * @returns {string}
         */
        sentence: function (refused, prefix, sentences) {
            var count = refused.filter(function (id) {
                return id.indexOf(prefix) === 0;
            }).length;

            return count === 0 ? '' : sentences[Math.min(count, sentences.length) - 1] || '';
        }
    };

    return Object.freeze(module);
});
