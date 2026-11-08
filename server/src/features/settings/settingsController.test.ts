import { randomUUID } from "node:crypto";
import { Server } from "node:http";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  EventSignupStrategy,
  LoginProvider,
} from "shared/config/eventConfigTypes";
import { ApiEndpoint } from "shared/constants/apiEndpoints";
import {
  DeleteSignupQuestionRequest,
  PostSettingsResponse,
  PostSignupQuestionRequest,
  SettingsPayload,
} from "shared/types/api/settings";
import { EmailNotificationTrigger } from "shared/types/emailNotification";
import {
  Settings,
  SignupQuestion,
  SignupQuestionType,
} from "shared/types/models/settings";
import { UserGroup } from "shared/types/models/user";
import {
  createSettings,
  findOrCreateSettings,
  saveSignupQuestion,
} from "server/features/settings/settingsRepository";
import { authorizedAs } from "server/test/utils/authorizedAs";
import { unsafelyUnwrap } from "server/test/utils/unsafelyUnwrapResult";
import { closeServer, startServer } from "server/utils/server";

let server: Server;

beforeEach(async () => {
  server = await startServer({
    dbConnString: globalThis.__MONGO_URI__,
    dbName: randomUUID(),
  });
});

afterEach(async () => {
  await closeServer(server);
});

describe(`GET ${ApiEndpoint.SETTINGS}`, () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("should return 200", async () => {
    const response = await request(server).get(ApiEndpoint.SETTINGS);
    expect(response.status).toEqual(200);
  });

  test("should return the build time as appBuildTime", async () => {
    vi.stubEnv("APP_BUILD_TIME", "1700000000");

    const response = await request(server).get(ApiEndpoint.SETTINGS);
    expect(response.status).toEqual(200);
    expect((response.body as SettingsPayload).appBuildTime).toEqual(
      "1700000000",
    );
  });

  test("should return empty appBuildTime without a build time", async () => {
    vi.stubEnv("APP_BUILD_TIME", undefined);

    const response = await request(server).get(ApiEndpoint.SETTINGS);
    expect(response.status).toEqual(200);
    expect((response.body as SettingsPayload).appBuildTime).toEqual("");
  });
});

describe(`POST ${ApiEndpoint.SETTINGS}`, () => {
  test("should return 401 without authorization", async () => {
    const response = await request(server).post(ApiEndpoint.SETTINGS);
    expect(response.status).toEqual(401);
  });

  test("should return 401 without admin authorization", async () => {
    const response = await request(server)
      .post(ApiEndpoint.SETTINGS)
      .set(await authorizedAs(UserGroup.USER, "testuser"));
    expect(response.status).toEqual(401);
  });

  test("should return 422 with invalid body", async () => {
    const response = await request(server)
      .post(ApiEndpoint.SETTINGS)
      .send({ appOpen: "not boolean" })
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    expect(response.status).toEqual(422);
  });

  test("should return updated settings with full or partial update", async () => {
    const testSignupQuestion: SignupQuestion = {
      programItemId: "123456",
      questionFi: "Test message",
      questionEn: "public message",
      private: false,
      type: SignupQuestionType.TEXT,
      selectOptions: [],
    };

    // Full update
    const testSettings: Settings = {
      appOpen: true,
      adminMessageFi: "",
      adminMessageEn: "",
      signupQuestions: [testSignupQuestion],
      signupStrategy: EventSignupStrategy.LOTTERY,
      programUpdateLastRun: "2023-05-07T07:00:00.000Z",
      assignmentLastRun: "2023-05-07T07:00:00.000Z",
      latestServerStartTime: "2023-05-07T07:00:00.000Z",
      loginProvider: LoginProvider.LOCAL,
      emailNotificationTrigger: [
        EmailNotificationTrigger.ACCEPTED,
        EmailNotificationTrigger.REJECTED,
      ],
    };

    const fullUpdateResponse = await request(server)
      .post(ApiEndpoint.SETTINGS)
      .send(testSettings)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    expect(fullUpdateResponse.status).toEqual(200);
    expect(fullUpdateResponse.body).toEqual({
      status: "success",
      message: "Update settings success",
      settings: testSettings,
    });

    // Partial update
    const partialSettings: Partial<Settings> = {
      signupStrategy: EventSignupStrategy.DIRECT,
    };

    const partialUpdateResponse = await request(server)
      .post(ApiEndpoint.SETTINGS)
      .send(partialSettings)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    expect(partialUpdateResponse.status).toEqual(200);
    expect(partialUpdateResponse.body).toEqual({
      status: "success",
      message: "Update settings success",
      settings: { ...testSettings, signupStrategy: EventSignupStrategy.DIRECT },
    });
  });

  test("should store and return admin message in both languages", async () => {
    const adminMessageFi = "Havaittu ongelma, selvitämme asiaa";
    const adminMessageEn = "Some issue detected, we're investigating";

    const updateResponse = await request(server)
      .post(ApiEndpoint.SETTINGS)
      .send({ adminMessageFi, adminMessageEn })
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    expect(updateResponse.status).toEqual(200);
    expect((updateResponse.body as PostSettingsResponse).status).toEqual(
      "success",
    );

    const getResponse = await request(server).get(ApiEndpoint.SETTINGS);
    const settings = getResponse.body as SettingsPayload;
    expect(settings.adminMessageFi).toEqual(adminMessageFi);
    expect(settings.adminMessageEn).toEqual(adminMessageEn);

    // Clearing the message stores empty strings
    await request(server)
      .post(ApiEndpoint.SETTINGS)
      .send({ adminMessageFi: "", adminMessageEn: "" })
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    const clearedResponse = await request(server).get(ApiEndpoint.SETTINGS);
    const clearedSettings = clearedResponse.body as SettingsPayload;
    expect(clearedSettings.adminMessageFi).toEqual("");
    expect(clearedSettings.adminMessageEn).toEqual("");
  });
});

describe(`POST ${ApiEndpoint.SIGNUP_QUESTION}`, () => {
  test("should return 401 without valid authorization", async () => {
    const response = await request(server).post(ApiEndpoint.SIGNUP_QUESTION);
    expect(response.status).toEqual(401);
  });

  test("should return 401 with user authorization", async () => {
    const response = await request(server)
      .post(ApiEndpoint.SIGNUP_QUESTION)
      .set(await authorizedAs(UserGroup.USER, "testuser"));
    expect(response.status).toEqual(401);
  });

  test("should return 401 with helper authorization", async () => {
    const response = await request(server)
      .post(ApiEndpoint.SIGNUP_QUESTION)
      .set(await authorizedAs(UserGroup.HELPER, "helper"));
    expect(response.status).toEqual(401);
  });

  test("should return 200 with admin authorization", async () => {
    const requestData: PostSignupQuestionRequest = {
      signupQuestion: {
        programItemId: "123",
        questionFi: "Character level",
        questionEn: "public message",
        private: false,
        type: SignupQuestionType.TEXT,
        selectOptions: [],
      },
    };

    const response = await request(server)
      .post(ApiEndpoint.SIGNUP_QUESTION)
      .send(requestData)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));
    expect(response.status).toEqual(200);
  });

  test("should add new text sign-up question", async () => {
    await createSettings();

    const requestData: PostSignupQuestionRequest = {
      signupQuestion: {
        programItemId: "123",
        questionFi: "Character level",
        questionEn: "public message",
        private: false,
        type: SignupQuestionType.TEXT,
        selectOptions: [],
      },
    };

    await request(server)
      .post(ApiEndpoint.SIGNUP_QUESTION)
      .send(requestData)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    const settings = unsafelyUnwrap(await findOrCreateSettings());

    expect(settings.signupQuestions).toHaveLength(1);
    expect(settings.signupQuestions[0]).toMatchObject(
      requestData.signupQuestion,
    );
  });

  test("should add new select sign-up question", async () => {
    await createSettings();

    const requestData: PostSignupQuestionRequest = {
      signupQuestion: {
        programItemId: "123",
        questionFi: "Character level",
        questionEn: "public message",
        private: false,
        type: SignupQuestionType.SELECT,
        selectOptions: [
          { optionFi: "Option 1", optionEn: "Option 1" },
          { optionFi: "Option 2", optionEn: "Option 2" },
          { optionFi: "Option 3", optionEn: "Option 3" },
        ],
      },
    };

    await request(server)
      .post(ApiEndpoint.SIGNUP_QUESTION)
      .send(requestData)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    const settings = unsafelyUnwrap(await findOrCreateSettings());

    expect(settings.signupQuestions).toHaveLength(1);
    expect(settings.signupQuestions[0]).toMatchObject(
      requestData.signupQuestion,
    );
  });
});

describe(`DELETE ${ApiEndpoint.SIGNUP_QUESTION}`, () => {
  test("should return 401 without valid authorization", async () => {
    const response = await request(server).delete(ApiEndpoint.SIGNUP_QUESTION);
    expect(response.status).toEqual(401);
  });

  test("should return 401 with user authorization", async () => {
    const response = await request(server)
      .delete(ApiEndpoint.SIGNUP_QUESTION)
      .set(await authorizedAs(UserGroup.USER, "testuser"));
    expect(response.status).toEqual(401);
  });

  test("should return 401 with helper authorization", async () => {
    const response = await request(server)
      .delete(ApiEndpoint.SIGNUP_QUESTION)
      .set(await authorizedAs(UserGroup.HELPER, "helper"));
    expect(response.status).toEqual(401);
  });

  test("should return 200 with admin authorization", async () => {
    const requestData: DeleteSignupQuestionRequest = { programItemId: "123" };

    const response = await request(server)
      .delete(ApiEndpoint.SIGNUP_QUESTION)
      .send(requestData)
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));
    expect(response.status).toEqual(200);
  });

  test("should delete sign-up question", async () => {
    await createSettings();

    const signupQuestion: SignupQuestion = {
      programItemId: "123",
      questionFi: "Character level",
      questionEn: "public message",
      private: false,
      type: SignupQuestionType.SELECT,
      selectOptions: [
        { optionFi: "Option 1", optionEn: "Option 1" },
        { optionFi: "Option 2", optionEn: "Option 2" },
        { optionFi: "Option 3", optionEn: "Option 3" },
      ],
    };

    await saveSignupQuestion(signupQuestion);

    const settings = unsafelyUnwrap(await findOrCreateSettings());
    expect(settings.signupQuestions).toHaveLength(1);

    await request(server)
      .delete(ApiEndpoint.SIGNUP_QUESTION)
      .send({ programItemId: "123" })
      .set(await authorizedAs(UserGroup.ADMIN, "admin"));

    const updatedSettings = unsafelyUnwrap(await findOrCreateSettings());
    expect(updatedSettings.signupQuestions).toHaveLength(0);
  });
});
