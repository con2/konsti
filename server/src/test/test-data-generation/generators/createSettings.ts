import { faker } from "@faker-js/faker";
import { zip } from "remeda";
import { SignupQuestionType } from "shared/types/models/settings";
import { findProgramItems } from "server/features/program-item/programItemRepository";
import {
  findOrCreateSettings,
  saveSignupQuestion,
} from "server/features/settings/settingsRepository";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { logger } from "server/utils/logger";
import { shuffleArray } from "server/utils/shuffleArray";

const NUMBER_OF_TEST_QUESTIONS = 20;

const testQuestions = (): string[] => {
  const questions = [];
  for (let i = 0; i < NUMBER_OF_TEST_QUESTIONS; i++) {
    questions.push(faker.lorem.sentence());
  }
  return questions;
};

export const createSettings = async (): Promise<void> => {
  logger.info("Generate settings data");

  unsafelyUnwrap(await findOrCreateSettings());

  const programItems = unsafelyUnwrap(await findProgramItems());
  const shuffledProgramItems = shuffleArray(programItems);

  const promises = zip(testQuestions(), shuffledProgramItems).map(
    async ([testQuestion, randomProgramItem]) => {
      logger.info(
        `Add test question ${testQuestion} to program item ${randomProgramItem.title}`,
      );

      unsafelyUnwrap(
        await saveSignupQuestion({
          programItemId: randomProgramItem.programItemId,
          questionFi: testQuestion,
          questionEn: testQuestion,
          private: Math.random() < 0.5,
          type: SignupQuestionType.TEXT,
          selectOptions: [],
        }),
      );
    },
  );

  await Promise.all(promises);
};
