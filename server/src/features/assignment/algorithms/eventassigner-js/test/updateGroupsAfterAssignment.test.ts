import { describe, expect, it } from "vitest";
import {
  PhantomEvents,
  UnassignedGroups,
} from "server/features/assignment/algorithms/eventassigner-js/typings";
import { updateGroupsAfterAssignment } from "server/features/assignment/algorithms/eventassigner-js/updateGroupsAfterAssignment";
import { Event, Group, id } from "server/types/assignmentTypes";
import { assignment, eventWithGroups, groups } from "./groupAndEventInputs";

const getPhantomEvents = (
  entries: { id: number; min: number; max: number }[] = [],
): PhantomEvents => {
  const phantomEvents = [...entries] as unknown as PhantomEvents;
  phantomEvents.createEntry = (newEntry) => {
    phantomEvents.push(newEntry);
  };
  phantomEvents.removeEntry = (eventId) => {
    phantomEvents.splice(
      phantomEvents.findIndex((event) => event.id === eventId),
      1,
    );
  };
  phantomEvents.includesEvent = (event) =>
    phantomEvents.some((phantomEvent) => phantomEvent.id === event.id) ? 1 : 0;
  return phantomEvents;
};

const phantomEvents22And551 = getPhantomEvents([
  { id: 22, min: 4, max: 5 },
  { id: 551, min: 3, max: 5 },
]);
const unassignedGroups = groups.slice() as UnassignedGroups;

unassignedGroups.countPlayers = () =>
  unassignedGroups.reduce((total, group) => total + group.size, 0);
describe("#updateGroupsAfterAssignemnt", () => {
  describe("With assignment to already happening event", () => {
    const runMode = "real";
    const res = updateGroupsAfterAssignment(
      eventWithGroups,
      phantomEvents22And551,
      groups,
      unassignedGroups,
      assignment,
      groups[0]!,
      12,
      runMode,
    );

    it("should remove group from all other events", () => {
      const eventWhereGroupsShouldBeEmpty = res.returnEvents.find(
        (e) => e.id === 4,
      );
      expect(eventWhereGroupsShouldBeEmpty?.groups).toHaveLength(0);
    });

    it("should not add event 4 as a phantom event", () => {
      expect(res.returnPhantomEvents.filter((e) => e.id === 4)).toHaveLength(0);
    });

    it("should set deficit to 2", () => {
      expect(res.returnDeficit).toBe(2);
    });
  });

  describe("With assignment to phantom event that turns to real event", () => {
    const runMode = "phantomToReal";
    const res = updateGroupsAfterAssignment(
      eventWithGroups,
      phantomEvents22And551,
      groups,
      unassignedGroups,
      assignment,
      groups[4]!,
      551,
      runMode,
    );

    it("should remove assigned groups from all other events", () => {
      const getGroupIds = (eventId: number): id[] | undefined =>
        res.returnEvents.find((e) => e.id === eventId)?.groups;
      expect(getGroupIds(53)).toEqual([44]);
      expect(getGroupIds(1)).toEqual([]);
    });
    it("should set id 100 to be an unassigned group", () => {
      const unAssignedGroup = res.returnUnassignedGroups.find(
        (g) => g.id === 100,
      );
      expect(unAssignedGroup?.id).toBe(100);
    });
  });
});

it.each(["real", "phantomToReal"] as const)(
  "should keep the group's id when its event falls below the minimum in %s mode",
  (runmode) => {
    const moving: Group = { id: "moving", size: 1, pref: ["left", "joined"] };
    const staying: Group = { id: "staying", size: 1, pref: ["left"] };
    const events: Event[] = [
      { id: "left", min: 2, max: 3, groups: ["moving", "staying"] },
      { id: "joined", min: 1, max: 3, groups: ["moving"] },
    ];

    const { returnAssignment } = updateGroupsAfterAssignment(
      events,
      getPhantomEvents(),
      [moving, staying],
      [] as unknown as UnassignedGroups,
      [
        { id: "moving", assignment: "joined" },
        { id: "staying", assignment: "left" },
      ],
      moving,
      "joined",
      runmode,
    );

    expect(returnAssignment).toEqual([
      { id: "moving", assignment: "joined" },
      { id: "staying", assignment: -1 },
    ]);
  },
);

it("should not add a group to the unassigned groups twice", () => {
  const assigned: Group = { id: "assigned", size: 1, pref: ["event"] };
  const waiting: Group = { id: "waiting", size: 1, pref: ["event"] };

  const { returnUnassignedGroups } = updateGroupsAfterAssignment(
    [{ id: "event", min: 1, max: 1, groups: ["assigned"] }],
    getPhantomEvents(),
    [assigned, waiting],
    [waiting] as unknown as UnassignedGroups,
    [
      { id: "assigned", assignment: "event" },
      { id: "waiting", assignment: -1 },
    ],
    assigned,
    "event",
    "real",
  );

  expect(returnUnassignedGroups).toEqual([waiting]);
});
