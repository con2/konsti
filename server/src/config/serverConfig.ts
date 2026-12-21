import { configGetter } from "shared/config/configGetter";
import { EmailNotificationTrigger } from "shared/types/emailNotification";
import { ServerEnv, getServerEnv } from "server/config/serverEnv";

export interface ServerConfig {
  port: number;
  logLevel: ServerEnv["LOG_LEVEL"];
  dbConnString: string;
  dbName: string;
  jwtSecretKey: string;
  jwtSecretKeyAdmin: string;
  jwtSecretKeyHelp: string;
  allowedCorsOrigins: readonly string[];
  padgAssignmentRounds: number;
  randomAssignmentRounds: number;
  bundleCompression: boolean;
  autoUpdateProgramEnabled: boolean;
  programUpdateInterval: string;
  updateProgramItemPopularityEnabled: boolean;
  useLocalProgramFile: boolean;
  autoAssignAttendeesEnabled: boolean;
  firstSignupBonus: number;
  additionalFirstSignupBonus: number;
  statsDataDir: string;
  autoAssignDelay: number;
  autoAssignInterval: string;
  useTestTime: boolean;
  localKompassiFile: string;
  consoleLogFormatJson: boolean;
  enableLoggingInTests: boolean;
  onlyCronjobs: boolean;
  cronjobsAndBackendSameInstance: boolean;
  logMissingScheduleItems: boolean; // If scheduleItems is missing, program item is ignored
  emailNotificationQueueWorkerCount: number;
  emailNotificationTrigger: readonly EmailNotificationTrigger[];
  emailSendFromAddress: string;
  emailSMTPHost: string;
  emailSMTPPort: number;
  emailSMTPUsername: string;
  emailSMTPPassword: string;
}

export const combineConfig = (env: ServerEnv): ServerConfig => {
  // PORT_OFFSET lets several local instances (e.g. one per git worktree) run side
  // by side without colliding: it shifts the server and client ports by the same
  // amount and picks a per-instance dev database name. Default 0 keeps the classic
  // 5000/8000 ports.
  const defaultServerPort = 5000 + env.PORT_OFFSET;
  const clientPort = 8000 + env.PORT_OFFSET;
  const devDbName =
    env.PORT_OFFSET === 0 ? "konsti" : `konsti-${env.PORT_OFFSET}`;

  const commonConfig = {
    // Server settings
    port: env.PORT ?? defaultServerPort,
    onlyCronjobs: env.ONLY_CRONJOBS,
    cronjobsAndBackendSameInstance: false, // Set this to run cronjobs and http/api server on same instance

    // App settings
    bundleCompression: true,

    // Event settings
    padgAssignmentRounds: 5,
    randomAssignmentRounds: 300,
    firstSignupBonus: 20,
    additionalFirstSignupBonus: 5,
    useLocalProgramFile: false,
    localKompassiFile: "program-ropecon-2026.json",

    // Statistics
    statsDataDir: "src/features/statistics/datafiles",

    // Logging: LOG_LEVEL caps winston console output, e.g. "debug" enables the
    // debug logs and the Playwright scripts set "warn" to hide the per-request
    // info logs
    logLevel: env.LOG_LEVEL,

    // Tests
    enableLoggingInTests: false,

    // Data checks
    logMissingScheduleItems: false,

    // Email notifications
    emailNotificationTrigger: [
      EmailNotificationTrigger.ACCEPTED,
      EmailNotificationTrigger.REJECTED,
      EmailNotificationTrigger.PROGRAM_ITEM_CANCELLED,
      EmailNotificationTrigger.PROGRAM_ITEM_DELETED,
      EmailNotificationTrigger.PROGRAM_ITEM_NO_KONSTI_SIGNUP_ANYMORE,
      EmailNotificationTrigger.PROGRAM_ITEM_NO_LOTTERY_ANYMORE,
      EmailNotificationTrigger.PROGRAM_ITEM_TIME_CHANGED,
    ],
    emailNotificationQueueWorkerCount: 1,
    emailSendFromAddress: "Konsti <konsti@kompassi.eu>",
    emailSMTPHost: "smtp.ethereal.email",
    emailSMTPPort: 587,
    emailSMTPUsername: "",
    emailSMTPPassword: "",
  };

  switch (env.SETTINGS) {
    case "production":
      return {
        ...commonConfig,
        dbConnString: env.CONN_STRING,
        dbName: "konsti",
        jwtSecretKey: env.JWT_SECRET_KEY,
        jwtSecretKeyAdmin: env.JWT_SECRET_KEY_ADMIN,
        jwtSecretKeyHelp: env.JWT_SECRET_KEY_HELP,
        allowedCorsOrigins: env.CORS_WHITELIST,
        consoleLogFormatJson: true,

        // Dev
        useTestTime: false,

        // Program update cron
        autoUpdateProgramEnabled: false,
        programUpdateInterval: "5,10,15,20,25,35,40,45,50,55 * * * *",

        // Program update
        updateProgramItemPopularityEnabled: true,

        // Attendee assign cron
        autoAssignAttendeesEnabled: false,
        autoAssignInterval: "0,30 * * * *",
        autoAssignDelay: 1000 * 5,
        emailSendFromAddress: "Konsti <konsti@kompassi.eu>",
        emailSMTPHost: "sr1.pahaip.fi",
        emailSMTPPort: 25,
      };
    case "staging":
      return {
        ...commonConfig,
        dbConnString: env.CONN_STRING,
        dbName: "konsti",
        jwtSecretKey: env.JWT_SECRET_KEY,
        jwtSecretKeyAdmin: env.JWT_SECRET_KEY_ADMIN,
        jwtSecretKeyHelp: env.JWT_SECRET_KEY_HELP,
        allowedCorsOrigins: env.CORS_WHITELIST,
        consoleLogFormatJson: true,

        // Dev
        useTestTime: true,

        // Program update cron
        autoUpdateProgramEnabled: false,
        programUpdateInterval: "5,10,15,20,25,35,40,45,50,55 * * * *",

        // Program update
        updateProgramItemPopularityEnabled: true,

        // Attendee assign cron
        autoAssignAttendeesEnabled: false,
        autoAssignInterval: "0,30 * * * *",
        autoAssignDelay: 1000 * 5,
      };
    case "development":
    case "ci":
    case undefined:
      return {
        ...commonConfig,
        dbConnString: env.CONN_STRING,
        dbName: env.DB_NAME ?? devDbName,
        jwtSecretKey: "secret",
        jwtSecretKeyAdmin: "admin secret",
        jwtSecretKeyHelp: "help secret",
        allowedCorsOrigins: [
          ...env.CORS_WHITELIST,
          `http://localhost:${clientPort}`,
          `http://localhost:${defaultServerPort}`,
          `http://127.0.0.1:${clientPort}`,
          `http://127.0.0.1:${defaultServerPort}`,
        ],
        consoleLogFormatJson: false,

        // Dev
        useTestTime: true,

        // Program update cron
        autoUpdateProgramEnabled: false,
        programUpdateInterval: "5,10,15,20,25,35,40,45,50,55 * * * *",

        // Program update
        updateProgramItemPopularityEnabled: true,

        // Attendee assign cron
        autoAssignAttendeesEnabled: false,
        autoAssignInterval: "0,30 * * * *",
        autoAssignDelay: 1000 * 1,
      };
  }
};

export const serverConfig = configGetter(combineConfig(getServerEnv()));
