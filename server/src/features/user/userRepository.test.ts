import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { afterEach, beforeEach, expect, test } from "vitest";
import { testProgramItem } from "shared/tests/testProgramItem";
import { MongoDbError } from "shared/types/api/errors";
import { makeErrorResult } from "shared/utils/result";
import { db } from "server/db/mongodb";
import { saveProgramItems } from "server/features/program-item/programItemRepository";
import {
  findUser,
  findUsers,
  saveUser,
} from "server/features/user/userRepository";
import { mockUser, mockUser2 } from "server/test/mock-data/mockUser";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";

beforeEach(async () => {
  await db.connectToDb(globalThis.__MONGO_URI__, randomUUID());
});

afterEach(async () => {
  await mongoose.disconnect();
});

test("should insert new user into collection", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);

  const user = unsafelyUnwrap(await findUser(mockUser.username));
  expect(user).toMatchObject({
    username: mockUser.username,
    password: mockUser.passwordHash,
    serial: mockUser.serial,
    userGroup: mockUser.userGroup,
    groupCode: mockUser.groupCode,
  });
});

test("should give each new user a distinct userId that reads back unchanged", async () => {
  await saveProgramItems([testProgramItem]);
  const firstUser = unsafelyUnwrap(await saveUser(mockUser));
  const secondUser = unsafelyUnwrap(await saveUser(mockUser2));

  expect(firstUser.userId).not.toEqual("");
  expect(firstUser.userId).not.toEqual(secondUser.userId);

  const storedUser = unsafelyUnwrap(await findUser(mockUser.username));
  expect(storedUser?.userId).toEqual(firstUser.userId);
});

test("should find all users", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);
  await saveUser(mockUser2);

  const users = unsafelyUnwrap(await findUsers());
  expect(users).toHaveLength(2);
});

test("should not insert a second user with an existing username", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);

  const duplicateResult = await saveUser({
    ...mockUser,
    serial: "9999ZZZZ",
  });

  // Reported distinctly from a generic failure so callers can tell that
  // nothing was written and retry under a different username
  expect(duplicateResult).toEqual(makeErrorResult(MongoDbError.DUPLICATE_KEY));
  expect(unsafelyUnwrap(await findUsers())).toHaveLength(1);
});

test("should not insert a second user with an existing serial", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);

  const duplicateResult = await saveUser({
    ...mockUser2,
    serial: mockUser.serial,
  });

  expect(duplicateResult).toEqual(
    makeErrorResult(MongoDbError.DUPLICATE_SERIAL),
  );
  expect(unsafelyUnwrap(await findUsers())).toHaveLength(1);
});

test("should not insert a second user with an existing kompassiId", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser({ ...mockUser, kompassiId: "42" });

  const duplicateResult = await saveUser({
    ...mockUser2,
    kompassiId: "42",
  });

  expect(duplicateResult).toEqual(makeErrorResult(MongoDbError.DUPLICATE_KEY));
  expect(unsafelyUnwrap(await findUsers())).toHaveLength(1);
});

// The "" every local account shares must not collide with itself
test("should allow many users without a Kompassi account", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);
  await saveUser(mockUser2);

  expect(unsafelyUnwrap(await findUsers())).toHaveLength(2);
});

test("should find users by username", async () => {
  await saveProgramItems([testProgramItem]);
  await saveUser(mockUser);
  await saveUser(mockUser2);

  const users = unsafelyUnwrap(await findUsers([mockUser.username]));
  expect(users).toHaveLength(1);
  expect(users[0].username).toEqual(mockUser.username);
});
