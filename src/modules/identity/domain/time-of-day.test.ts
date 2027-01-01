import { describe, expect, it } from "vitest";
import { timeOfDay } from "./time-of-day";

describe("parte do dia", () => {
  it.each([
    [0, "night"],
    [4, "night"],
    [5, "morning"],
    [11, "morning"],
    [12, "afternoon"],
    [17, "afternoon"],
    [18, "night"],
    [23, "night"],
  ])("às %i horas é %s", (hour, expected) => {
    expect(timeOfDay(hour)).toBe(expected);
  });
});
