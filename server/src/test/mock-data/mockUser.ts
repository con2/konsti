import { DIRECT_SIGNUP_PRIORITY } from "shared/constants/signups";
import {
  testProgramItem,
  testProgramItem2,
} from "shared/tests/testProgramItem";
import { LotterySignup, UserGroup } from "shared/types/models/user";
import { SignupRepositoryAddSignup } from "server/features/direct-signup/directSignupTypes";
import { NewUser } from "server/types/userTypes";

// The ids are fixed so a test can name a user's id without reading the saved user back
export interface MockUser extends NewUser {
  userId: string;
}

export const mockUser: MockUser = {
  userId: "mock-user-id",
  kompassiId: "",
  username: "Test User",
  passwordHash: "$2a$10$RfH4QV71FPDta0wWfCwFreyAWJIZSTB7Rzmn8atwRldJWANuDDIpe", // Hash for password 'password'
  userGroup: UserGroup.USER,
  serial: "1234ABCD",
  groupCode: "0",
  email: "user@example.com",
};

export const mockUser2: MockUser = {
  userId: "mock-user-2-id",
  kompassiId: "",
  username: "Test User 2",
  passwordHash: "testpass",
  userGroup: UserGroup.USER,
  serial: "5678IDJL",
  groupCode: "0",
  email: "user@example.com",
};

export const mockUser3: MockUser = {
  userId: "mock-user-3-id",
  kompassiId: "",
  username: "Test User 3",
  passwordHash: "testpass",
  userGroup: UserGroup.USER,
  serial: "jhertyee",
  groupCode: "0",
  email: "user@example.com",
};

export const mockUser4: MockUser = {
  userId: "mock-user-4-id",
  kompassiId: "",
  username: "Test User 4",
  passwordHash: "testpass",
  userGroup: UserGroup.USER,
  serial: "urtyjjjtyy",
  groupCode: "0",
  email: "user@example.com",
};

export const mockUser5: MockUser = {
  userId: "mock-user-5-id",
  kompassiId: "",
  username: "Test User 5",
  passwordHash: "testpass",
  userGroup: UserGroup.USER,
  serial: "ootehhjjj",
  groupCode: "0",
};

export const mockLotterySignups: readonly [LotterySignup, LotterySignup] = [
  {
    programItemId: testProgramItem.programItemId,
    priority: 1,
    signedToStartTime: testProgramItem.startTime,
  },
  {
    programItemId: testProgramItem2.programItemId,
    priority: 1,
    signedToStartTime: testProgramItem2.startTime,
  },
];

export const mockPostDirectSignupRequest: SignupRepositoryAddSignup = {
  userId: mockUser.userId,
  directSignupProgramItemId: testProgramItem.programItemId,
  signedToStartTime: testProgramItem.startTime,
  signupTime: testProgramItem.startTime,
  message: "",
  priority: DIRECT_SIGNUP_PRIORITY,
};

export const mockPostDirectSignupRequest2: SignupRepositoryAddSignup = {
  userId: mockUser.userId,
  directSignupProgramItemId: testProgramItem2.programItemId,
  signedToStartTime: testProgramItem2.startTime,
  signupTime: testProgramItem2.startTime,
  message: "",
  priority: DIRECT_SIGNUP_PRIORITY,
};
