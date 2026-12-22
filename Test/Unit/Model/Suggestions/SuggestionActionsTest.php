<?php
/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

declare(strict_types=1);

namespace Hryvinskyi\MegaMenuAdminUi\Test\Unit\Model\Suggestions;

use Hryvinskyi\AdminSetupWizard\Api\Exception\InvalidWizardRequestException;
use Hryvinskyi\MegaMenuAdminUi\Model\Admin\SignedInAdmin;
use Hryvinskyi\MegaMenuAdminUi\Model\Menus\DraftBars;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionActions;
use Hryvinskyi\MegaMenuAdminUi\Model\Suggestions\SuggestionPreview;
use Hryvinskyi\MegaMenuApi\Api\Suggestion\SuggestionsInterface;
use Magento\Framework\Exception\InputException;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class SuggestionActionsTest extends TestCase
{
    private const STAMP = ['menu' => 3, 'store' => 2, 'generation' => 8, 'revision' => 0, 'baseKey' => 'draft-0'];

    public function testAnEditUsesTheSignedInAdminAndTheWholeReviewStamp(): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $service->expects(self::once())->method('accept')
            ->with(3, 2, 8, 0, 'draft-0', ['title'], 'editor', 'New title')->willReturn(19);
        $result = $this->actions($service)->accept(self::STAMP + [
            'ids' => ['title'], 'text' => 'New title', 'actor' => 'someone else',
        ]);
        self::assertSame(['version' => 19], $result);
    }

    public function testAllTranslationIdsReachOneDraftWriteWithoutAReplacementTitle(): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $service->expects(self::once())->method('accept')
            ->with(3, 2, 8, 0, 'draft-0', ['a', 'b'], 'editor', null)->willReturn(27);
        self::assertSame(['version' => 27], $this->actions($service)->accept(self::STAMP + ['ids' => ['a', 'b']]));
    }

    public function testRejectionNamesTheReviewedItemWithoutEditingTheMenu(): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $service->expects(self::once())->method('reject')->with(3, 2, 8, 0, 'draft-0', 'quiet');
        $service->expects(self::never())->method('accept');
        $this->actions($service)->reject(self::STAMP + ['id' => 'quiet']);
    }

    public function testAStarterRetryKeepsItsStoreAndPurpose(): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $service->expects(self::once())->method('refresh')->with(3, 2, true);
        $this->actions($service)->refresh(['menu' => 3, 'store' => 2, 'initial' => true]);
    }

    public function testAReviewSaysWhatItsModelIsAllowedAlsoWhenItMayNotBeAsked(): void
    {
        $status = ['available' => true, 'model' => 'sample', 'budget' => '$2.00', 'spent' => '$2.00',
            'exhausted' => true];
        $service = $this->createStub(SuggestionsInterface::class);
        $service->method('review')->willReturn(['ai' => false]);
        $service->method('status')->willReturn($status);

        self::assertSame($status, $this->actions($service)->review(['menu' => 3, 'store' => 2])['provider']);
    }

    public function testRefusedTextBecomesAnInputFaultWithoutTheEngineMessage(): void
    {
        $service = $this->createStub(SuggestionsInterface::class);
        $service->method('accept')->willThrowException(new InputException(__('Invalid value')));
        $this->expectException(InvalidWizardRequestException::class);
        $this->actions($service)->accept(self::STAMP + ['ids' => ['a'], 'text' => '<a>']);
    }

    /** @return iterable<string, array{array<string,mixed>}> */
    public static function invalidAnswers(): iterable
    {
        yield 'fractional menu' => [['menu' => 1.5]];
        yield 'admin store' => [['store' => 0]];
        yield 'non-numeric generation' => [['generation' => '8x']];
        yield 'missing revision' => [['revision' => null]];
        yield 'blank version base' => [['baseKey' => ' ']];
        yield 'empty batch' => [['ids' => []]];
        yield 'associative batch' => [['ids' => ['title' => 'a']]];
        yield 'invalid second id' => [['ids' => ['a', 2]]];
        yield 'non-text edit' => [['text' => false]];
    }

    /** @param array<string,mixed> $fields */
    #[DataProvider('invalidAnswers')]
    public function testIncompleteAnswersCannotReachTheDraft(array $fields): void
    {
        $service = $this->createMock(SuggestionsInterface::class);
        $service->expects(self::never())->method('accept');
        $this->expectException(InvalidWizardRequestException::class);
        $this->actions($service)->accept($fields + self::STAMP + ['ids' => ['a']]);
    }

    private function actions(SuggestionsInterface $service): SuggestionActions
    {
        $admin = $this->createStub(SignedInAdmin::class);
        $admin->method('userName')->willReturn('editor');
        return new SuggestionActions(
            $service,
            $admin,
            $this->createStub(SuggestionPreview::class),
            $this->createStub(DraftBars::class)
        );
    }
}
