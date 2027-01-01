import { describe, expect, it } from "vitest";
import { FIRS } from "../../../../backend/src/kingdom/kingdom.firs";
import { FIR_TREES } from "./winter/scene";

describe("ели Снежной долины", () => {
  it("список сервера совпадает с клиентским: сервер рубит по номеру ели", () => {
    expect(FIR_TREES).toEqual(FIRS);
  });
});
