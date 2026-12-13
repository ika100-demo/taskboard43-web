import { afterEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function stubFetch(status: number, body: unknown) {
  vi.stubEnv("TASK_API_URL", "http://api");
  const mock = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}

describe("createTaskAction", () => {
  it("returns invalid without calling the API", async () => {
    const fetchMock = stubFetch(201, {});
    const result = await createTaskAction({ title: "  ", due_date: "2027-02-30" });
    expect(result.status).toBe("invalid");
    if (result.status === "invalid") {
      expect(Object.keys(result.fields).sort()).toEqual(["due_date", "title"]);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("trims the title and sends a blank due date as null", async () => {
    const task = { id: "1", title: "Call Bob", due_date: null };
    const fetchMock = stubFetch(201, task);
    const result = await createTaskAction({ title: "  Call Bob  ", due_date: "  " });
    expect(result).toEqual({ status: "created", task });
    const init = (fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1];
    expect(JSON.parse(init.body)).toEqual({ title: "Call Bob", due_date: null });
  });

  it("sends a trimmed due date", async () => {
    const fetchMock = stubFetch(201, { id: "1", title: "A", due_date: "2027-02-01" });
    await createTaskAction({ title: "A", due_date: " 2027-02-01 " });
    const init = (fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1];
    expect(JSON.parse(init.body)).toEqual({ title: "A", due_date: "2027-02-01" });
  });

  it("passes through a rejected (409) result", async () => {
    stubFetch(409, { detail: "Task limit of 10000 reached" });
    expect(await createTaskAction({ title: "A", due_date: "" })).toEqual({
      status: "rejected",
      message: "Task limit of 10000 reached",
    });
  });

  it("passes through API 422 field messages", async () => {
    stubFetch(422, { detail: [{ loc: ["body", "title"], msg: "too short", type: "x" }] });
    expect(await createTaskAction({ title: "A", due_date: "" })).toEqual({
      status: "invalid",
      fields: { title: "too short" },
    });
  });

  it("maps a thrown error to unavailable", async () => {
    // A throwing getter simulates any unexpected failure inside the action.
    const input = {
      title: "ok",
      get due_date(): string {
        throw new Error("boom");
      },
    };
    expect(await createTaskAction(input)).toEqual({ status: "unavailable" });
  });
});
