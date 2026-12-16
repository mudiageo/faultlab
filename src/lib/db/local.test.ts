import { describe, expect, it } from "vite-plus/test";
import { localDb } from "./local";

describe("local database", () => {
  it("is inert during SSR or without IndexedDB", () => {
    expect(localDb()).toBeNull();
  });
});
