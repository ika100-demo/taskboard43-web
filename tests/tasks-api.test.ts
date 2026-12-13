import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTask, listTasks } from "@/lib/tasks/api";

const fetchMock = vi.fn();

function reply(status: number, body: unknown) {
  fetchMock.mockResolvedValueOnce(
    new Response(typeof body === "string" ? body : JSON.stringify(body), { status }),
  );
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("TASK_API_URL", "http://api:8000/");
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const A = { id: "1", title: "A", due_date: "2027-01-15" };
const B = { id: "2", title: "B", due_date: null };
const C = { id: "3", title: "C", due_date: "2027-03-01" };

describe("listTasks", () => {
  it("maps 200 to ok in API order and calls the stripped URL", async () => {
    reply(200, [A, B, C]);
    expect(await listTasks()).toEqual({ status: "ok", tasks: [A, B, C] });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api:8000/tasks");
    expect(init.cache).toBe("no-store");
    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      Accept: "application/json",
    });
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it("maps [] to ok with no tasks", async () => {
    reply(200, []);
    expect(await listTasks()).toEqual({ status: "ok", tasks: [] });
  });

  it.each([
    ["503", 503, []],
    ["unlisted status", 418, []],
    ["non-array body", 200, { a: 1 }],
    ["wrong item shape", 200, [{ id: 1, title: "x", due_date: null }]],
    ["bad due_date", 200, [{ id: "1", title: "x", due_date: 5 }]],
    ["non-JSON", 200, "<html>"],
  ])("maps %s to unavailable", async (_n, status, body) => {
    reply(status, body);
    expect(await listTasks()).toEqual({ status: "unavailable" });
  });

  it("maps a refused connection to unavailable", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await listTasks()).toEqual({ status: "unavailable" });
  });

  it("maps a timeout to unavailable", async () => {
    fetchMock.mockRejectedValueOnce(new DOMException("timed out", "TimeoutError"));
    expect(await listTasks()).toEqual({ status: "unavailable" });
  });

  it("is unavailable without TASK_API_URL and does not call fetch", async () => {
    vi.stubEnv("TASK_API_URL", "");
    expect(await listTasks()).toEqual({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("createTask", () => {
  it("sends the exact body and maps 201 to created", async () => {
    const task = { id: "9", title: "Call Bob", due_date: "2027-02-01" };
    reply(201, task);
    expect(await createTask({ title: "Call Bob", due_date: "2027-02-01" })).toEqual({
      status: "created",
      task,
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api:8000/tasks");
    expect(init.method).toBe("POST");
    expect(init.body).toBe('{"title":"Call Bob","due_date":"2027-02-01"}');
  });

  it("sends null for an empty due date", async () => {
    reply(201, { id: "9", title: "x", due_date: null });
    await createTask({ title: "x", due_date: null });
    expect(fetchMock.mock.calls[0][1].body).toBe('{"title":"x","due_date":null}');
  });

  it("maps 409 to rejected", async () => {
    reply(409, { detail: "Duplicate" });
    expect(await createTask({ title: "x", due_date: null })).toEqual({
      status: "rejected",
      message: "Duplicate",
    });
  });

  it.each([
    ["array loc", ["body", "title"]],
    ["string loc", "title"],
    ["dotted loc", "body.title"],
  ])("maps 422 with %s to invalid", async (_n, loc) => {
    reply(422, { detail: [{ loc, msg: "first" }, { loc, msg: "second" }] });
    expect(await createTask({ title: "", due_date: null })).toEqual({
      status: "invalid",
      fields: { title: "first" },
    });
  });

  it("maps 422 for both fields", async () => {
    reply(422, {
      detail: [
        { loc: ["body", "due_date"], msg: "bad date" },
        { loc: ["body", "title"], msg: "bad title" },
      ],
    });
    expect(await createTask({ title: "", due_date: "x" })).toEqual({
      status: "invalid",
      fields: { due_date: "bad date", title: "bad title" },
    });
  });

  it.each([
    ["422 without matching loc", 422, { detail: [{ loc: ["body", "other"], msg: "m" }] }],
    ["422 detail string", 422, { detail: "nope" }],
    ["409 detail not a string", 409, { detail: [] }],
    ["201 bad body", 201, { id: 1 }],
    ["503", 503, {}],
    ["500", 500, {}],
    ["200", 200, {}],
  ])("maps %s to unavailable", async (_n, status, body) => {
    reply(status, body);
    expect(await createTask({ title: "x", due_date: null })).toEqual({ status: "unavailable" });
  });

  it("maps refusal and timeout to unavailable without retrying", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ status: "unavailable" });
    fetchMock.mockRejectedValueOnce(new DOMException("t", "TimeoutError"));
    expect(await createTask({ title: "x", due_date: null })).toEqual({ status: "unavailable" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("is unavailable without TASK_API_URL", async () => {
    vi.stubEnv("TASK_API_URL", "");
    expect(await createTask({ title: "x", due_date: null })).toEqual({ status: "unavailable" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
