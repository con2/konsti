import { describe, expect, it } from "vitest";
import { Event, Group } from "server/types/assignmentTypes";
import { PhantomEvents, UnassignedGroups } from "../typings";
// eslint-disable-next-line import/named
import { updateGroupsAfterAssignment } from "../updateGroupsAfterAssignment";
import { assignment, eventWithGroups, groups } from "./groupAndEventInputs";

const phantomEvents = [
  {
    id: 22,
    min: 4,
    max: 5,
  },
  {
    id: 551,
    min: 3,
    max: 5,
  },
] as unknown as PhantomEvents;
phantomEvents.createEntry = (newEntry) => {
  phantomEvents.push({
    id: newEntry.id,
    min: newEntry.min,
    max: newEntry.max,
  });
};

phantomEvents.removeEntry = (event) => {
  const ind = phantomEvents.findIndex(
    (e) => e.id === (event as unknown as Event).id,
  );
  phantomEvents.splice(ind, 1);
};

phantomEvents.includesEvent = (event) => {
  if (phantomEvents.filter((e) => e.id === event.id).length === 1) {
    return 1;
  } else {
    return 0;
  }
};
const unassignedGroups = groups.slice() as UnassignedGroups;

unassignedGroups.countPlayers = () =>
  unassignedGroups.reduce((total, group) => total + group.size, 0);
describe("#updateGroupsAfterAssignemnt", () => {
  describe("With assignment to already happening event", () => {
    const runMode = "real";
    const res = updateGroupsAfterAssignment(
      eventWithGroups,
      phantomEvents,
      groups,
      unassignedGroups,
      assignment,
      groups[0],
      12,
      runMode,
    );

    it("should remove group from all other events", () => {
      const eventWhereGroupsShouldBeEmpty = res.returnEvents.filter(
        (e) => e.id === 4,
      )[0];
      expect(eventWhereGroupsShouldBeEmpty.groups).toHaveLength(0);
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
      phantomEvents,
      groups,
      unassignedGroups,
      assignment,
      groups[4],
      551,
      runMode,
    );

    it("should remove assigned groups from all other evets", () => {
      const eventWhereShouldNotBe13InGroups = res.returnEvents.filter(
        (e) => e.id === 53,
      );
      expect(eventWhereShouldNotBe13InGroups).not.toContain(13);
      const anotherEvenetWhereShouldNotBe13InGroups = res.returnEvents.filter(
        (e) => e.id === 1,
      );
      expect(anotherEvenetWhereShouldNotBe13InGroups).not.toContain(13);
      expect(anotherEvenetWhereShouldNotBe13InGroups).not.toContain(14);
    });
    it("should set id 100 to be an unassigned group", () => {
      const unAssignedGroup = res.returnUnassignedGroups.filter(
        (g) => g.id === 100,
      )[0];
      expect(unAssignedGroup.id).toBe(100);
    });
  });
});

const getPhantomEvents = (): PhantomEvents => {
  const phantomEvents = [] as unknown as PhantomEvents;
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
