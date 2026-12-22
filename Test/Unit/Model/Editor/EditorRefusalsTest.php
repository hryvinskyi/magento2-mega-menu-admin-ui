<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\ExpiredDraftException;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\InvalidDesignAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\InvalidPlacementAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\InvalidRuleAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\InvalidTreeAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\NothingToPublishAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\PublishRefusedAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\RefusedPlacementException;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\StaleDraftAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\TooLargeBodyAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\TooLargeBodyException;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\PublishNotAllowedAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\PublishNotAllowedException;
use Hryvinskyi\MegaMenuAdminUi\Model\Versions\Refusal\VersionRefusedAnswer;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidDesignException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidRuleException;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\MenuRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Exception\NothingToPublishException;
use Hryvinskyi\MegaMenuApi\Api\Exception\PublishRefusedException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use Hryvinskyi\MegaMenuApi\Api\Exception\VersionRefusedException;
use Hryvinskyi\MegaMenuApi\Api\MenuRefusal;
use Hryvinskyi\MegaMenuApi\Api\PublishRefusal;
use Hryvinskyi\MegaMenuApi\Api\VersionRefusal;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Throwable;

/**
 * The editor's endpoints tell their refusals apart, because the screen answers each one differently: a tree the
 * engine refuses names the place of the fault and the person mends it, and so do a Design and a placement the engine
 * refuses and a rule that is not one about a visit; a draft someone else has saved leaves nothing to try again, and
 * a draft that does not differ from what is live is already published; a draft too large to send for the preview is
 * refused as too large, never decoded; a draft kept for the preview that has gone is asked for again after the next
 * render, never mended. A menu the engine refuses is not a refused
 * placement of the editor's save: the menus page meets those refusals too, and answers each with its own reason.
 * A publish set for a time that is not after now, a campaign that cannot end because it does not run, a version that
 * cannot become the draft because it was never published, each is answered with its reason; changing a campaign
 * with dates without the right to publish is refused as not allowed, as the admin refuses an endpoint it may not use
 *
 * Each answer answers its own refusal and passes every other one on, so no refusal is ever reported as another.
 */
class EditorRefusalsTest extends TestCase
{
    private const PLACE = 'kids[0].kids[0].kids[0].ident';
    private const WRONG_TREE = 'a tree the engine refuses';
    private const SOMEONE_ELSE_SAVED = 'a draft someone else has saved';
    private const NOTHING_TO_PUBLISH = 'a draft that does not differ from what is live';
    private const WRONG_DESIGN = 'a Design the engine refuses';
    private const WRONG_PLACEMENT = 'a placement the engine refuses';
    private const MENU_REFUSED = 'a menu the engine refuses a store view for';
    private const WRONG_RULE = 'a rule that is not one about a visit';
    private const TOO_LARGE = 'a body larger than a draft sent for the preview may be';
    private const DRAFT_GONE = 'a draft kept for the preview that has gone';
    private const TIME_NOT_AHEAD = 'a publish set for a time that is not after now';
    private const NOT_LIVE = 'a campaign ended that does not run now';
    private const NOT_REGULAR = 'a version made the draft that was never published';
    private const MAY_NOT_PUBLISH = 'a campaign with dates changed without the right to publish';

    /**
     * @return array<string, array{class-string<RefusalAnswerInterface>, string, array{status: int,
     *     body: array<string, string>}|null}>
     */
    public static function refusals(): array
    {
        return [
            'a tree the engine refuses' => [
                InvalidTreeAnswer::class,
                self::WRONG_TREE,
                ['status' => 422, 'body' => ['refused' => 'invalid_tree', 'path' => self::PLACE]],
            ],
            'a draft someone else has saved, to the tree answer' => [
                InvalidTreeAnswer::class,
                self::SOMEONE_ELSE_SAVED,
                null,
            ],
            'a draft someone else has saved' => [
                StaleDraftAnswer::class,
                self::SOMEONE_ELSE_SAVED,
                ['status' => 409, 'body' => ['refused' => 'stale_draft']],
            ],
            'a tree the engine refuses, to the stale answer' => [
                StaleDraftAnswer::class,
                self::WRONG_TREE,
                null,
            ],
            'a draft that does not differ from what is live' => [
                NothingToPublishAnswer::class,
                self::NOTHING_TO_PUBLISH,
                ['status' => 422, 'body' => ['refused' => 'nothing_to_publish']],
            ],
            'a tree the engine refuses, to the publish answer' => [
                NothingToPublishAnswer::class,
                self::WRONG_TREE,
                null,
            ],
            'a Design the engine refuses' => [
                InvalidDesignAnswer::class,
                self::WRONG_DESIGN,
                ['status' => 422, 'body' => ['refused' => 'invalid_design', 'path' => 'design.hl']],
            ],
            'a tree the engine refuses, to the Design answer' => [InvalidDesignAnswer::class, self::WRONG_TREE, null],
            'a placement the engine refuses' => [
                InvalidPlacementAnswer::class,
                self::WRONG_PLACEMENT,
                ['status' => 422, 'body' => ['refused' => 'invalid_placement', 'path' => 'placement.stores']],
            ],
            'a menu refused, to the placement answer, since the menus page meets it too' => [
                InvalidPlacementAnswer::class,
                self::MENU_REFUSED,
                null,
            ],
            'a rule that is not one about a visit' => [
                InvalidRuleAnswer::class,
                self::WRONG_RULE,
                ['status' => 422, 'body' => ['refused' => 'invalid_rule', 'path' => 'conditions[1].type']],
            ],
            'a tree the engine refuses, to the rule answer' => [InvalidRuleAnswer::class, self::WRONG_TREE, null],
            'a body larger than a draft sent for the preview may be' => [
                TooLargeBodyAnswer::class,
                self::TOO_LARGE,
                ['status' => 413, 'body' => ['refused' => 'too_large']],
            ],
            'a tree the engine refuses, to the too-large answer' => [TooLargeBodyAnswer::class, self::WRONG_TREE, null],
            'a draft kept for the preview that has gone' => [
                ExpiredDraftAnswer::class,
                self::DRAFT_GONE,
                ['status' => 410, 'body' => ['refused' => 'expired_draft']],
            ],
            'a tree the engine refuses, to the gone-draft answer' => [ExpiredDraftAnswer::class, self::WRONG_TREE, null],
            'a publish set for a time that is not after now' => [
                PublishRefusedAnswer::class,
                self::TIME_NOT_AHEAD,
                ['status' => 422, 'body' => ['refused' => 'time_not_ahead']],
            ],
            'a draft that does not differ, to the answer of every refused publish' => [
                PublishRefusedAnswer::class,
                self::NOTHING_TO_PUBLISH,
                ['status' => 422, 'body' => ['refused' => 'nothing_to_publish']],
            ],
            'a tree the engine refuses, to the refused-publish answer' => [
                PublishRefusedAnswer::class,
                self::WRONG_TREE,
                null,
            ],
            'a campaign ended that does not run now' => [
                VersionRefusedAnswer::class,
                self::NOT_LIVE,
                ['status' => 422, 'body' => ['refused' => 'campaign_not_live']],
            ],
            'a version made the draft that was never published' => [
                VersionRefusedAnswer::class,
                self::NOT_REGULAR,
                ['status' => 422, 'body' => ['refused' => 'not_regular']],
            ],
            'a tree the engine refuses, to the refused-version answer' => [
                VersionRefusedAnswer::class,
                self::WRONG_TREE,
                null,
            ],
            'a campaign with dates changed without the right to publish' => [
                PublishNotAllowedAnswer::class,
                self::MAY_NOT_PUBLISH,
                ['status' => 403, 'body' => ['refused' => 'publish_not_allowed']],
            ],
            'a tree the engine refuses, to the not-allowed answer' => [
                PublishNotAllowedAnswer::class,
                self::WRONG_TREE,
                null,
            ],
        ];
    }

    /**
     * @param class-string<RefusalAnswerInterface> $answer
     * @param array{status: int, body: array<string, string>}|null $expected
     */
    #[DataProvider('refusals')]
    public function testEachRefusalOfTheEditorIsAnsweredByItsOwnAnswerAlone(
        string $answer,
        string $refusal,
        ?array $expected
    ): void {
        $failures = [
            self::WRONG_TREE => static fn (): Throwable
                => new InvalidTreeException(__('The field "ident" is required.'), self::PLACE),
            self::SOMEONE_ELSE_SAVED => static fn (): Throwable
                => new StaleDraftException(__('The draft was saved by someone else.')),
            self::NOTHING_TO_PUBLISH => static fn (): Throwable
                => new NothingToPublishException(__('The draft does not differ from what is live.')),
            self::WRONG_DESIGN => static fn (): Throwable
                => new InvalidDesignException(__('The accent is no colour.'), 'design.hl'),
            self::WRONG_PLACEMENT => static fn (): Throwable
                => new RefusedPlacementException(__('The shop has no such store view.'), 'placement.stores'),
            self::MENU_REFUSED => static fn (): Throwable => new MenuRefusedException(
                __('A menu for the header needs at least one store view.'),
                MenuRefusal::NoStoreView,
                path: 'placement.stores'
            ),
            self::WRONG_RULE => static fn (): Throwable
                => new InvalidRuleException(__('The rule asks about the weather.'), 'conditions[1].type'),
            self::TOO_LARGE => static fn (): Throwable
                => new TooLargeBodyException(__('The body is larger than a draft sent for the preview may be.')),
            self::DRAFT_GONE => static fn (): Throwable
                => new ExpiredDraftException(__('The draft kept for the preview has gone.')),
            self::TIME_NOT_AHEAD => static fn (): Throwable
                => new PublishRefusedException(__('The time is not after now.'), PublishRefusal::TimeNotAhead),
            self::NOT_LIVE => static fn (): Throwable
                => new VersionRefusedException(__('The campaign does not run now.'), VersionRefusal::CampaignNotLive),
            self::NOT_REGULAR => static fn (): Throwable
                => new VersionRefusedException(__('The version was never published.'), VersionRefusal::NotRegular),
            self::MAY_NOT_PUBLISH => static fn (): Throwable
                => new PublishNotAllowedException(__('Changing a campaign with dates takes the right to publish.')),
        ];

        self::assertSame($expected, (new $answer())->answer($failures[$refusal]()));
    }
}
