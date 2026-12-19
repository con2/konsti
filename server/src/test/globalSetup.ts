import { MongoMemoryServer } from "mongodb-memory-server";
import { mongoDbVersion } from "server/test/mongoDbVersion";

// Each mutation testing worker runs its own vitest, so each needs its own port, starting one
// past the port an ordinary test run uses
const mutationWorker = process.env.STRYKER_MUTATOR_WORKER;
export const mongoDbPort =
  47233 + (mutationWorker === undefined ? 0 : 1 + Number(mutationWorker));

let mongoDb: MongoMemoryServer;

export const setup = async (): Promise<void> => {
  process.env.MONGOMS_VERSION = mongoDbVersion;
  mongoDb = await MongoMemoryServer.create({
    instance: {
      port: mongoDbPort,
      // Windows takes too long to stop a mongod that holds thousands of open files. An idle table's
      // file closes after ten minutes by default, and only once a checkpoint, by default every
      // sixty seconds, has written it, so both are shortened to let go of files during the run.
      args: [
        "--wiredTigerEngineConfigString=file_manager=(close_handle_minimum=0,close_idle_time=1,close_scan_interval=1)",
        "--syncdelay",
        "10",
      ],
    },
  });
};

export const teardown = async (): Promise<void> => {
  await mongoDb.stop();
};
