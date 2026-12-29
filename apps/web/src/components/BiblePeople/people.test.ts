import { describe, expect, it } from "vitest";
import { PEOPLE } from "@/content/biblePeople/catalog";
import { refHref, refLabel } from "@/content/biblePeople/refs";
import { statusOf, withOpened, withQuizResult } from "./progress";
import { filterPeople } from "./search";

const ids = (query: string, filter: "all" | "old" | "new" = "all") => filterPeople(PEOPLE, query, filter).map((p) => p.id);

describe("bible people", () => {
  it("filters by testament and searches names in any language", () => {
    expect(ids("")).toHaveLength(12);
    expect(ids("", "old")).toHaveLength(6);
    expect(ids("", "new")).toHaveLength(6);
    expect(ids("петр")).toEqual(["peter"]);
    expect(ids("Moses")).toEqual(["moses"]);
    expect(ids("иоанн", "new")).toEqual(["john-baptist", "john-apostle"]);
    expect(ids("давид", "new")).toEqual([]);
  });

  it("marks a person studied only after passing the quiz and keeps the best score", () => {
    let p = withOpened({}, "david");
    expect(statusOf(p.david)).toBe("started");
    p = withQuizResult(p, "david", 4, 7);
    expect(statusOf(p.david)).toBe("started");
    p = withQuizResult(p, "david", 6, 7);
    p = withQuizResult(p, "david", 2, 7);
    expect(p.david.quizBest).toBe(6);
    expect(statusOf(p.david)).toBe("done");
    expect(statusOf(undefined)).toBe("new");
  });

  it("links to the existing reader", () => {
    expect(refHref("JHN 3:16-18")).toBe("/bible/JHN?chapter=3&verse=16");
    expect(refHref("GEN 12")).toBe("/bible/GEN?chapter=12");
    expect(refLabel("JHN 3:16-18", "ru")).toBe("Иоанна 3:16-18");
  });
});
