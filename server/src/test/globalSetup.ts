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
      // WiredTiger keeps an idle table's file open for ten minutes, which also holds back the
      // removal of a dropped database's files until then. A second lets them go during the run.
      args: [
        "--wiredTigerEngineConfigString=file_manager=(close_handle_minimum=0,close_idle_time=1,close_scan_interval=1)",
      ],
    },
  });
};

export const teardown = async (): Promise<void> => {
  await mongoDb.stop();
};
