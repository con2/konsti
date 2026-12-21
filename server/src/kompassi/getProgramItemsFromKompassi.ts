import fs from "node:fs";
import path from "node:path";
import { unique } from "remeda";
import { ZodError, z } from "zod";
import { eventConfig } from "shared/config/eventConfig";
import { EventName } from "shared/config/eventConfigTypes";
import { KompassiError } from "shared/types/api/errors";
import { ProgramType } from "shared/types/models/programItem";
import { exhaustiveSwitchGuard } from "shared/utils/exhaustiveSwitchGuard";
import {
  Result,
  makeErrorResult,
  makeSuccessResult,
} from "shared/utils/result";
import { serverConfig } from "server/config/serverConfig";
import { getProgramItemsFromFullProgram } from "server/kompassi/getProgramItemsFromFullProgram";
import {
  KompassiKonstiProgramType,
  KompassiProgramItem,
  KompassiProgramItemSchema,
} from "server/kompassi/kompassiProgramItem";
import { logger } from "server/utils/logger";

export const getProgramItemsFromKompassi = async (): Promise<
  Result<KompassiProgramItem[], KompassiError>
> => {
  const eventProgramItemsResult =
    await testHelperWrapper.getEventProgramItems();
  if (!eventProgramItemsResult.ok) {
    return eventProgramItemsResult;
  }

  const eventProgramItems = eventProgramItemsResult.value;

  if (!Array.isArray(eventProgramItems)) {
    logger.error(
      new Error("Invalid Kompassi response format, should be array"),
    );
    return makeErrorResult(KompassiError.INVALID_RESPONSE);
  }

  if (eventProgramItems.length === 0) {
    logger.warn("No program items found in Kompassi");
    return makeErrorResult(KompassiError.NO_PROGRAM_ITEMS);
  }

  logger.info(`Loaded ${eventProgramItems.length} event program items`);

  const programItems = getProgramItemsFromFullProgram(eventProgramItems);

  return programItems.length === 0
    ? makeErrorResult(KompassiError.NO_VALID_PROGRAM_ITEMS)
    : makeSuccessResult(programItems);
};

const getProgramItemId = (programItem: unknown): unknown => {
  return !!programItem &&
    typeof programItem === "object" &&
    "slug" in programItem
    ? programItem.slug
    : "<unknown>";
};

const getProgramItemIsCancelled = (programItem: unknown): unknown => {
  return !!programItem &&
    typeof programItem === "object" &&
    "isCancelled" in programItem
    ? programItem.isCancelled
    : "<unknown>";
};

export const parseProgramItem = (
  programItem: unknown,
  schema: typeof KompassiProgramItemSchema,
): KompassiProgramItem | undefined => {
  if (
    eventConfig
      .get()
      .ignoreProgramItemsIds.includes(getProgramItemId(programItem) as string)
  ) {
    return;
  }

  const result = schema.safeParse(programItem);

  if (result.success) {
    return result.data;
  }

  if (result.error instanceof ZodError) {
    result.error.issues.map((issue) => {
      // Don't log missing scheduleItems error if program item is cancelled
      if (String(issue.path) === "scheduleItems") {
        const isCancelled = getProgramItemIsCancelled(programItem);
        if (isCancelled) {
          return;
        }
      }
      logger.error(
        new Error(
          `Invalid program item ${String(getProgramItemId(programItem))} at path ${issue.path.join(".")}: ${issue.message}`,
        ),
      );
    });
    return;
  }

  logger.error(
    new Error(
      `Unknown error while parsing program item ${String(getProgramItemId(programItem))}`,
      { cause: result.error },
    ),
  );
};

const getEventProgramItems = async (): Promise<
  Result<unknown, KompassiError>
> => {
  const { useLocalProgramFile } = serverConfig.get();

  return useLocalProgramFile
    ? getProgramFromLocalFile()
    : await getProgramFromServer();
};

// This helper wrapper is needed to make Vitest spyOn() work
//  https://github.com/vitest-dev/vitest/issues/1329
export const testHelperWrapper = {
  getEventProgramItems,
};

const getProgramFromLocalFile = (): Result<unknown, KompassiError> => {
  logger.info("GET event program from local filesystem");

  const { localKompassiFile } = serverConfig.get();

  const rawData = fs.readFileSync(
    path.join(
      import.meta.dirname,
      `../test/kompassi-data-dumps/${localKompassiFile}`,
    ),
    "utf8",
  );

  return makeSuccessResult(JSON.parse(rawData));
};

const KompassiResponseFormSchema = z.object({
  data: z.object({
    event: z.object({ program: z.object({ programs: z.array(z.unknown()) }) }),
  }),
});

export const eventNameToKompassiEventName = (eventName: EventName): string => {
  switch (eventName) {
    case EventName.ROPECON:
      return "ropecon";
    case EventName.HITPOINT:
      return "hitpoint";
    case EventName.SOLMUKOHTA:
      return "solmukohta";
    case EventName.TRACON:
      return "tracon";
    default:
      return exhaustiveSwitchGuard(eventName);
  }
};

const fetchTimeoutMs = 1000 * 30;

export const getProgramFromServer = async (): Promise<
  Result<unknown, KompassiError>
> => {
  logger.info("GET event program from remote server");

  const { eventName, eventYear, activeProgramTypes } = eventConfig.get();

  const url = "https://kompassi.eu/graphql";
  const body = {
    query: `
      query ProgramListQuery($event: String!, $programTypes: [String!]! ) {
          event(slug: $event) {
              program {
                  programs(hidePast: false, filters: [{ dimension: "konsti", values: $programTypes }]) {
                      slug
                      title
                      description
                      cachedHosts
                      cachedDimensions
                      cachedAnnotations
                      isCancelled
                      scheduleItems {
                          slug
                          title
                          startTime
                          endTime
                          lengthMinutes
                          location
                          isCancelled
                          cachedAnnotations
                      }
                  }
              }
          }
      }
    `,
    variables: {
      event: `${eventNameToKompassiEventName(eventName)}${eventYear}`,
      programTypes:
        mapKonstiProgramTypesToKompassiProgramTypes(activeProgramTypes),
    },
  };
  const headers = { "Content-Type": "application/json" };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      // Well inside the 5-minute update interval, so a hung Kompassi fails this tick rather
      // than blocking the next one
      signal: AbortSignal.timeout(fetchTimeoutMs),
    });
    // An error page is not JSON, so parsing it would report a syntax error instead of the status
    if (!response.ok) {
      logger.error(
        new Error(
          `Error downloading program items from Kompassi: responded ${response.status} ${response.statusText}`,
        ),
      );
      return makeErrorResult(KompassiError.UNKNOWN_ERROR);
    }
    const responseData = await response.json();
    const result = KompassiResponseFormSchema.safeParse(responseData);
    if (!result.success) {
      logger.error(
        new Error(
          "Error downloading program items from Kompassi: Invalid return value format",
          { cause: result.error },
        ),
      );
      return makeErrorResult(KompassiError.UNKNOWN_ERROR);
    }
    const programItems = result.data.data.event.program.programs;
    return makeSuccessResult(programItems);
  } catch (error) {
    logger.error(
      new Error("Error downloading program items from Kompassi", {
        cause: error,
      }),
    );
    return makeErrorResult(KompassiError.UNKNOWN_ERROR);
  }
};

// TODO: Only checks top level object keys, not nested object keys
export const checkUnknownKeys = (
  programItems: unknown[],
  schema: typeof KompassiProgramItemSchema,
): void => {
  const unknownKeys: string[] = programItems.flatMap((programItem) => {
    if (!programItem || typeof programItem !== "object") {
      return [];
    }

    return Object.keys(programItem).filter(
      (key) => !Object.prototype.hasOwnProperty.call(schema.shape, key),
    );
  });

  if (unknownKeys.length > 0) {
    logger.error(
      new Error(
        `Found unknown keys for program items: ${unique(unknownKeys).join(" ")}`,
      ),
    );
  }
};

export const mapKonstiProgramTypesToKompassiProgramTypes = (
  programTypes: ProgramType[],
): KompassiKonstiProgramType[] => {
  return programTypes.map((programType) => {
    switch (programType) {
      case ProgramType.TABLETOP_RPG:
        return KompassiKonstiProgramType.TABLETOP_RPG;

      case ProgramType.LARP:
        return KompassiKonstiProgramType.LARP;

      case ProgramType.TOURNAMENT:
        return KompassiKonstiProgramType.TOURNAMENT;

      case ProgramType.WORKSHOP:
        return KompassiKonstiProgramType.WORKSHOP;

      case ProgramType.EXPERIENCE_POINT:
        return KompassiKonstiProgramType.EXPERIENCE_POINT;

      case ProgramType.OTHER:
        return KompassiKonstiProgramType.OTHER;

      case ProgramType.FLEAMARKET:
        return KompassiKonstiProgramType.FLEAMARKET;

      case ProgramType.ROUNDTABLE_DISCUSSION:
        return KompassiKonstiProgramType.ROUNDTABLE_DISCUSSION;

      case ProgramType.OTHER_GAMING:
        return KompassiKonstiProgramType.OTHER_GAMING;

      case ProgramType.BOARDGAME:
        return KompassiKonstiProgramType.BOARDGAME;

      default:
        return exhaustiveSwitchGuard(programType);
    }
  });
};
