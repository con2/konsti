import { randomUUID } from "node:crypto";
import { addHours, addMinutes, subMinutes } from "date-fns";
import mongoose from "mongoose";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { config } from "shared/config";
import { RemoveLotterySignupsStrategy } from "shared/config/eventConfigTypes";
import { mockParentStartTime } from "shared/tests/mockParentStartTime";
import {
  testProgramItem,
  testProgramItem2,
} from "shared/tests/testProgramItem";
import { UserAssignmentResult } from "shared/types/models/result";
import { db } from "server/db/mongodb";
import { getAssignmentResult } from "server/features/assignment/utils/assignmentTestUtils";
import { removeOverlapLotterySignups } from "server/features/assignment/utils/removeOverlapLotterySignups";
import {
  findProgramItems,
  saveLotteryRanForStartTime,
  savePassedOverForLottery,
  saveProgramItems,
} from "server/features/program-item/programItemRepository";
import { saveLotterySignups } from "server/features/user/lottery-signup/lotterySignupRepository";
import { findUser, saveUser } from "server/features/user/userRepository";
import {
  mockLotterySignups,
  mockUser,
  mockUser2,
  mockUser3,
} from "server/test/mock-data/mockUser";
import { getUserId } from "server/test/utils/getUserId";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";

beforeEach(async () => {
  await db.connectToDb(globalThis.__MONGO_URI__, randomUUID());
});

afterEach(async () => {
  vi.resetAllMocks();
  await mongoose.disconnect();
});

test("should remove overlapping lottery sign-ups from user", async () => {
  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
  });

  const programItemRemovedId = "program-item-removed-id";
  const startTimeRemoved = addMinutes(
    new Date(testProgramItem.startTime),
    testProgramItem.mins - 1,
  ).toISOString();

  const programItemNotRemovedId = "program-item-not-removed-id";
  const startTimeNotRemoved = addMinutes(
    new Date(testProgramItem.startTime),
    testProgramItem.mins,
  ).toISOString();

  await saveProgramItems([
    testProgramItem,
    {
      ...testProgramItem,
      programItemId: programItemRemovedId,
      startTime: startTimeRemoved,
    },
    {
      ...testProgramItem,
      programItemId: programItemNotRemovedId,
      startTime: startTimeNotRemoved,
    },
  ]);

  // User 1 received a direct sign-up and overlapping lottery sign-ups should be removed
  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: programItemRemovedId,
        priority: 1,
        signedToStartTime: startTimeRemoved,
      },
    ],
  });
  const user1Result: UserAssignmentResult = getAssignmentResult({
    userId: await getUserId(mockUser.username),
    username: mockUser.username,
  });

  // User 2 received a direct sign-up but doesn't have overlapping lottery sign-ups
  await saveUser(mockUser2);
  await saveLotterySignups({
    userId: await getUserId(mockUser2.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: programItemNotRemovedId,
        priority: 1,
        signedToStartTime: startTimeNotRemoved,
      },
    ],
  });
  const user2Result: UserAssignmentResult = getAssignmentResult({
    userId: await getUserId(mockUser2.username),
    username: mockUser2.username,
  });

  // User 3 didn't receive a direct sign-up in lottery so lottery sign-ups are not removed
  await saveUser(mockUser3);
  await saveLotterySignups({
    userId: await getUserId(mockUser3.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: programItemRemovedId,
        priority: 1,
        signedToStartTime: startTimeRemoved,
      },
      {
        programItemId: programItemNotRemovedId,
        priority: 1,
        signedToStartTime: startTimeNotRemoved,
      },
    ],
  });

  const results: UserAssignmentResult[] = [user1Result, user2Result];
  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    results,
    programItems,
    testProgramItem.startTime,
  );

  // User 1: One overlapping sign-up removed
  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(updatedUser?.lotterySignups.length).toEqual(1);
  expect(updatedUser?.lotterySignups).toMatchObject([
    {
      programItemId: testProgramItem.programItemId,
      signedToStartTime: testProgramItem.startTime,
    },
  ]);

  // User 2: No sign-ups removed
  const updatedUser2 = unsafelyUnwrap(await findUser(mockUser2.username));
  expect(updatedUser2?.lotterySignups.length).toEqual(2);
  expect(updatedUser2?.lotterySignups).toMatchObject([
    {
      programItemId: testProgramItem.programItemId,
      signedToStartTime: testProgramItem.startTime,
    },
    {
      programItemId: programItemNotRemovedId,
      signedToStartTime: startTimeNotRemoved,
    },
  ]);

  // User 3: No sign-ups removed
  const updatedUser3 = unsafelyUnwrap(await findUser(mockUser3.username));
  expect(updatedUser3?.lotterySignups.length).toEqual(3);
  expect(updatedUser3?.lotterySignups).toMatchObject([
    {
      programItemId: testProgramItem.programItemId,
      signedToStartTime: testProgramItem.startTime,
    },
    {
      programItemId: programItemRemovedId,
      signedToStartTime: startTimeRemoved,
    },
    {
      programItemId: programItemNotRemovedId,
      signedToStartTime: startTimeNotRemoved,
    },
  ]);
});

test("should remove all upcoming lottery sign-ups from user", async () => {
  const timeNow = new Date(testProgramItem.startTime).toISOString();

  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.ALL_UPCOMING,
  });

  const resultProgramItemId = "result-program-item-id";
  const resultProgramItemStartTime = new Date(timeNow).toISOString();

  const pastProgramItemId = "past-program-item-id";
  const pastProgramItemStartTime = subMinutes(
    new Date(timeNow),
    1,
  ).toISOString();

  const upcomingProgramItemId = "upcoming-program-item-id";
  const upcomingStartTime = addMinutes(new Date(timeNow), 1).toISOString();

  const upcomingProgramItemId2 = "upcoming-program-item-id-2";
  const upcomingStartTime2 = addHours(new Date(timeNow), 10).toISOString();

  await saveProgramItems([
    {
      ...testProgramItem,
      programItemId: resultProgramItemId,
      startTime: resultProgramItemStartTime,
    },
    {
      ...testProgramItem,
      programItemId: pastProgramItemId,
      startTime: pastProgramItemStartTime,
    },
    {
      ...testProgramItem,
      programItemId: upcomingProgramItemId,
      startTime: upcomingStartTime,
    },
    {
      ...testProgramItem,
      programItemId: upcomingProgramItemId2,
      startTime: upcomingStartTime2,
    },
  ]);

  // User received a direct sign-up and has one past and two upcoming lottery sign-ups
  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      {
        programItemId: resultProgramItemId,
        priority: 1,
        signedToStartTime: resultProgramItemStartTime,
      },
      {
        programItemId: pastProgramItemId,
        priority: 1,
        signedToStartTime: pastProgramItemStartTime,
      },
      {
        programItemId: upcomingProgramItemId,
        priority: 1,
        signedToStartTime: upcomingStartTime,
      },
      {
        programItemId: upcomingProgramItemId2,
        priority: 1,
        signedToStartTime: upcomingStartTime2,
      },
    ],
  });
  const userResult: UserAssignmentResult = {
    userId: await getUserId(mockUser.username),
    username: mockUser.username,
    assignmentSignup: {
      programItemId: resultProgramItemId,
      priority: 1,
      signedToStartTime: resultProgramItemStartTime,
    },
  };

  // User 2 didn't receive a direct sign-up so lottery sign-ups are not modified
  await saveUser(mockUser2);
  await saveLotterySignups({
    userId: await getUserId(mockUser2.username),
    lotterySignups: [
      {
        programItemId: pastProgramItemId,
        priority: 1,
        signedToStartTime: pastProgramItemStartTime,
      },
      {
        programItemId: upcomingProgramItemId,
        priority: 1,
        signedToStartTime: upcomingStartTime,
      },
    ],
  });

  const results: UserAssignmentResult[] = [userResult];
  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    results,
    programItems,
    resultProgramItemStartTime,
  );

  // Upcoming sign-ups removed
  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(updatedUser?.lotterySignups.length).toEqual(2);
  expect(updatedUser?.lotterySignups).toMatchObject([
    {
      programItemId: resultProgramItemId,
      signedToStartTime: resultProgramItemStartTime,
    },
    {
      programItemId: pastProgramItemId,
      signedToStartTime: pastProgramItemStartTime,
    },
  ]);

  // All sign-ups remaining
  const updatedUser2 = unsafelyUnwrap(await findUser(mockUser2.username));
  expect(updatedUser2?.lotterySignups.length).toEqual(2);
  expect(updatedUser2?.lotterySignups).toMatchObject([
    {
      programItemId: pastProgramItemId,
      signedToStartTime: pastProgramItemStartTime,
    },
    {
      programItemId: upcomingProgramItemId,
      signedToStartTime: upcomingStartTime,
    },
  ]);
});

test("should not remove upcoming lottery sign-ups when strategy is NONE", async () => {
  const timeNow = new Date(testProgramItem.startTime).toISOString();

  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.NONE,
  });

  const resultProgramItemId = "result-program-item-id";
  const resultProgramItemStartTime = new Date(timeNow).toISOString();

  // Starts while the won program item runs, where both OVERLAP and ALL_UPCOMING would remove it,
  // so keeping it shows NONE removes nothing rather than that the sign-up missed the window
  const upcomingProgramItemId = "upcoming-program-item-id";
  const upcomingStartTime = addMinutes(new Date(timeNow), 30).toISOString();

  await saveProgramItems([
    {
      ...testProgramItem,
      programItemId: resultProgramItemId,
      startTime: resultProgramItemStartTime,
    },
    {
      ...testProgramItem,
      programItemId: upcomingProgramItemId,
      startTime: upcomingStartTime,
    },
  ]);

  // User received a direct sign-up and has one upcoming lottery sign-up
  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      {
        programItemId: resultProgramItemId,
        priority: 1,
        signedToStartTime: resultProgramItemStartTime,
      },
      {
        programItemId: upcomingProgramItemId,
        priority: 1,
        signedToStartTime: upcomingStartTime,
      },
    ],
  });
  const userResult: UserAssignmentResult = {
    userId: await getUserId(mockUser.username),
    username: mockUser.username,
    assignmentSignup: {
      programItemId: resultProgramItemId,
      priority: 1,
      signedToStartTime: resultProgramItemStartTime,
    },
  };

  const results: UserAssignmentResult[] = [userResult];
  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    results,
    programItems,
    resultProgramItemStartTime,
  );

  // No sign-ups removed
  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(updatedUser?.lotterySignups.length).toEqual(2);
  expect(updatedUser?.lotterySignups).toMatchObject([
    {
      programItemId: resultProgramItemId,
      signedToStartTime: resultProgramItemStartTime,
    },
    {
      programItemId: upcomingProgramItemId,
      signedToStartTime: upcomingStartTime,
    },
  ]);
});

test("should not remove an upcoming lottery sign-up whose lottery has already run", async () => {
  const timeNow = new Date(testProgramItem.startTime).toISOString();

  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.ALL_UPCOMING,
  });

  const resultProgramItemId = "result-program-item-id";
  const resultProgramItemStartTime = new Date(timeNow).toISOString();

  // Lotteried where it used to sit and moved onto a later slot, so it reads as upcoming
  const lotteriedProgramItemId = "lotteried-program-item-id";
  const lotteriedStartTime = addHours(new Date(timeNow), 2).toISOString();

  await saveProgramItems([
    {
      ...testProgramItem,
      programItemId: resultProgramItemId,
      startTime: resultProgramItemStartTime,
    },
    {
      ...testProgramItem,
      programItemId: lotteriedProgramItemId,
      startTime: lotteriedStartTime,
    },
  ]);
  await saveLotteryRanForStartTime([
    {
      ...testProgramItem,
      programItemId: lotteriedProgramItemId,
      startTime: resultProgramItemStartTime,
    },
  ]);

  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      {
        programItemId: resultProgramItemId,
        priority: 1,
        signedToStartTime: resultProgramItemStartTime,
      },
      {
        programItemId: lotteriedProgramItemId,
        priority: 1,
        signedToStartTime: lotteriedStartTime,
      },
    ],
  });
  const userResult: UserAssignmentResult = {
    userId: await getUserId(mockUser.username),
    username: mockUser.username,
    assignmentSignup: {
      programItemId: resultProgramItemId,
      priority: 1,
      signedToStartTime: resultProgramItemStartTime,
    },
  };

  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    [userResult],
    programItems,
    resultProgramItemStartTime,
  );

  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(
    updatedUser?.lotterySignups.map((signup) => signup.programItemId),
  ).toEqual([resultProgramItemId, lotteriedProgramItemId]);
});

test("should not remove upcoming lottery sign-up with past parent startTime", async () => {
  const timeNow = new Date(testProgramItem.startTime).toISOString();
  const parentStartTime = subMinutes(new Date(timeNow), 30).toISOString();

  mockParentStartTime({
    programItem: testProgramItem,
    parentStartTime,
    eventConfig: {
      removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.ALL_UPCOMING,
    },
  });

  const resultProgramItemId = "lottery-result-program-item-id";
  const resultProgramItemStartTime = new Date(timeNow).toISOString();

  const upcomingProgramItemId = "upcoming-program-item-id";
  const upcomingStartTime = addMinutes(new Date(timeNow), 1).toISOString();

  await saveProgramItems([
    {
      ...testProgramItem2,
      programItemId: resultProgramItemId,
      startTime: resultProgramItemStartTime,
    },
    {
      ...testProgramItem,
      programItemId: upcomingProgramItemId,
      startTime: upcomingStartTime,
    },
  ]);

  // User received a direct sign-up and has one upcoming lottery sign-up with parent in past
  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      {
        programItemId: resultProgramItemId,
        priority: 1,
        signedToStartTime: resultProgramItemStartTime,
      },
      {
        programItemId: upcomingProgramItemId,
        priority: 1,
        signedToStartTime: upcomingStartTime,
      },
    ],
  });
  const userResult: UserAssignmentResult = {
    userId: await getUserId(mockUser.username),
    username: mockUser.username,
    assignmentSignup: {
      programItemId: resultProgramItemId,
      priority: 1,
      signedToStartTime: resultProgramItemStartTime,
    },
  };

  const results: UserAssignmentResult[] = [userResult];
  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    results,
    programItems,
    resultProgramItemStartTime,
  );

  // No sign-ups removed
  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(updatedUser?.lotterySignups.length).toEqual(2);
  expect(updatedUser?.lotterySignups).toMatchObject([
    {
      programItemId: resultProgramItemId,
      signedToStartTime: resultProgramItemStartTime,
    },
    {
      programItemId: upcomingProgramItemId,
      signedToStartTime: upcomingStartTime,
    },
  ]);
});

test("should not remove an overlapping lottery sign-up whose lottery has already run", async () => {
  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
  });

  // Lotteried where it used to sit and moved to start while the won program item runs
  const lotteriedProgramItemId = "lotteried-program-item-id";
  const lotteriedStartTime = addMinutes(
    new Date(testProgramItem.startTime),
    30,
  ).toISOString();

  await saveProgramItems([
    testProgramItem,
    {
      ...testProgramItem,
      programItemId: lotteriedProgramItemId,
      startTime: lotteriedStartTime,
    },
  ]);
  await saveLotteryRanForStartTime([
    {
      ...testProgramItem,
      programItemId: lotteriedProgramItemId,
      startTime: subMinutes(
        new Date(testProgramItem.startTime),
        60,
      ).toISOString(),
    },
  ]);

  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: lotteriedProgramItemId,
        priority: 1,
        signedToStartTime: lotteriedStartTime,
      },
    ],
  });

  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    [
      getAssignmentResult({
        userId: await getUserId(mockUser.username),
        username: mockUser.username,
      }),
    ],
    programItems,
    testProgramItem.startTime,
  );

  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(
    updatedUser?.lotterySignups.map((signup) => signup.programItemId),
  ).toEqual([testProgramItem.programItemId, lotteriedProgramItemId]);
});

test("should keep a winner's lottery sign-up for another program item in the same batch", async () => {
  // One lottery covers both, so the later one's lottery has just run too, though its own start
  // falls inside the program item they won
  mockParentStartTime({
    programItem: testProgramItem,
    parentStartTime: testProgramItem.startTime,
    eventConfig: {
      removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
    },
  });

  const laterInBatchStartTime = addHours(
    new Date(testProgramItem.startTime),
    1,
  ).toISOString();

  await saveProgramItems([
    testProgramItem,
    {
      ...testProgramItem2,
      parentId: testProgramItem.parentId,
      startTime: laterInBatchStartTime,
    },
  ]);

  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: testProgramItem2.programItemId,
        priority: 2,
        signedToStartTime: laterInBatchStartTime,
      },
    ],
  });

  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    [
      getAssignmentResult({
        userId: await getUserId(mockUser.username),
        username: mockUser.username,
      }),
    ],
    programItems,
    testProgramItem.startTime,
  );

  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(
    updatedUser?.lotterySignups.map((signup) => signup.programItemId),
  ).toEqual([testProgramItem.programItemId, testProgramItem2.programItemId]);
});

test("should not remove an overlapping lottery sign-up for a program item passed over for the lottery", async () => {
  vi.spyOn(config, "event").mockReturnValue({
    ...config.event(),
    removeLotterySignupsStrategy: RemoveLotterySignupsStrategy.OVERLAP,
  });

  // Passed over at the hour it used to sit at, then moved to start while the won one runs
  const passedOverProgramItemId = "passed-over-program-item-id";
  const passedOverStartTime = addMinutes(
    new Date(testProgramItem.startTime),
    30,
  ).toISOString();

  await saveProgramItems([
    testProgramItem,
    {
      ...testProgramItem,
      programItemId: passedOverProgramItemId,
      startTime: passedOverStartTime,
    },
  ]);
  await savePassedOverForLottery([passedOverProgramItemId]);

  await saveUser(mockUser);
  await saveLotterySignups({
    userId: await getUserId(mockUser.username),
    lotterySignups: [
      mockLotterySignups[0],
      {
        programItemId: passedOverProgramItemId,
        priority: 1,
        signedToStartTime: passedOverStartTime,
      },
    ],
  });

  const programItems = unsafelyUnwrap(await findProgramItems());

  await removeOverlapLotterySignups(
    [
      getAssignmentResult({
        userId: await getUserId(mockUser.username),
        username: mockUser.username,
      }),
    ],
    programItems,
    testProgramItem.startTime,
  );

  const updatedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(
    updatedUser?.lotterySignups.map((signup) => signup.programItemId),
  ).toEqual([testProgramItem.programItemId, passedOverProgramItemId]);
});
