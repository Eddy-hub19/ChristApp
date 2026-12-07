import { describe, expect, it } from "vitest";
import { duelOutcome } from "./quizData";
import { isPairGame, parseGameInvite, buildGameInviteMessage } from "@/lib/gameInviteMessage";

describe("quiz duel", () => {
  it("reads the outcome for each player", () => {
    expect(duelOutcome({ winner: "a" }, "a")).toBe("win");
    expect(duelOutcome({ winner: "a" }, "b")).toBe("lose");
    expect(duelOutcome({ winner: null }, "a")).toBe("draw");
  });

  it("quiz is an invitable pair game", () => {
    expect(isPairGame("quiz")).toBe(true);
    expect(parseGameInvite(buildGameInviteMessage("quiz"))).toEqual({ game: "quiz" });
  });
});
