<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Editor;

use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\InvalidTreeAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\NothingToPublishAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Editor\Refusal\StaleDraftAnswer;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\Refusal\RefusalAnswerInterface;
use Hryvinskyi\MegaMenuApi\Api\Exception\InvalidTreeException;
use Hryvinskyi\MegaMenuApi\Api\Exception\NothingToPublishException;
use Hryvinskyi\MegaMenuApi\Api\Exception\StaleDraftException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Throwable;

/**
 * The editor's endpoints tell their refusals apart, because the screen answers each one differently: a tree the
 * engine refuses names the place of the fault and the person mends it, a draft someone else has saved leaves
 * nothing to try again, and a draft that does not differ from what is live is already published
 *
 * Each answer answers its own refusal and passes every other one on, so no refusal is ever reported as another.
 */
class EditorRefusalsTest extends TestCase
{
    private const PLACE = 'kids[0].kids[0].kids[0].ident';
    private const WRONG_TREE = 'a tree the engine refuses';
    private const SOMEONE_ELSE_SAVED = 'a draft someone else has saved';
    private const NOTHING_TO_PUBLISH = 'a draft that does not differ from what is live';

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
        ];

        self::assertSame($expected, (new $answer())->answer($failures[$refusal]()));
    }
}
