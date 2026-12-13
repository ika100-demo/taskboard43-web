import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { vi } from "vitest";

import { TaskBoardLoader } from "@/app/_components/task-board-loader";

export const API = "http://taskboard43-api";
export const UNAVAILABLE = "Tasks are unavailable right now. Please try again later.";

export type ApiTask = { id: string; title: string; due_date: string | null };

export type Upstream = { status: number; body?: unknown; raw?: string } | { throws: Error };

export type Call = { method: string; url: string; body: unknown; signal: unknown };

export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function answer(up: Upstream): Response {
  if ("throws" in up) throw up.throws;
  if (up.raw !== undefined) return new Response(up.raw, { status: up.status });
  return jsonResponse(up.status, up.body);
}

/** Stubs TASK_API_URL and fetch. `get` / `post` produce the upstream answer per call. */
export function stubApi(handlers: { get?: () => Upstream; post?: () => Upstream }) {
  vi.stubEnv("TASK_API_URL", API);
  const calls: Call[] = [];
  const fetchMock = vi.fn(async (input: unknown, init?: { method?: string; body?: unknown; signal?: unknown }) => {
    const url = typeof input === "string" ? input : String((input as { url?: string }).url ?? input);
    const method = (init?.method ?? "GET").toUpperCase();
    const body = typeof init?.body === "string" ? (JSON.parse(init.body) as unknown) : undefined;
    calls.push({ method, url, body, signal: init?.signal });
    const handler = method === "POST" ? handlers.post : handlers.get;
    if (!handler) throw new Error(`unexpected ${method} ${url}`);
    return answer(handler());
  });
  vi.stubGlobal("fetch", fetchMock);
  return {
    calls,
    posts: () => calls.filter((c) => c.method === "POST"),
    gets: () => calls.filter((c) => c.method === "GET"),
  };
}

export async function renderStartPage() {
  const view = render(await TaskBoardLoader());
  return view;
}

export function titleInput(): HTMLInputElement {
  return screen.getByLabelText("Title") as HTMLInputElement;
}

export function dueInput(): HTMLInputElement {
  return screen.getByLabelText(/^Due date/) as HTMLInputElement;
}

export function fill(title: string, due: string) {
  fireEvent.change(titleInput(), { target: { value: title } });
  fireEvent.change(dueInput(), { target: { value: due } });
}

export function submit() {
  fireEvent.click(screen.getByRole("button", { name: /Add task|Adding/ }));
}

export async function submitValues(title: string, due: string) {
  fill(title, due);
  submit();
}

export function listTitles(): string[] {
  const list = screen.queryByRole("list");
  if (!list) return [];
  return Array.from(list.querySelectorAll("li")).map((li) => li.textContent ?? "");
}

export async function settled(check: () => void) {
  await waitFor(check, { timeout: 2000 });
}
