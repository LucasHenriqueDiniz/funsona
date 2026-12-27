// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { apiFetch } from "@/lib/auth-fetch";
import AgentKeys from "./AgentKeys";

vi.mock("@/lib/auth-fetch", () => ({ apiFetch: vi.fn() }));
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

let root: Root;
const button = (label: string) => [...document.querySelectorAll("button")].find((one) => one.textContent === label);
const click = (label: string) => act(async () => button(label)!.click());
const created = () => vi.mocked(apiFetch).mock.calls.filter(([, options]) => options?.method === "POST").map(([path, options]) => [path, options?.body]);

async function write(name: string) {
  const input = document.querySelector("input")!;
  await act(async () => {
    // React only hears a change that did not go through the value it controls.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, name);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

beforeEach(async () => {
  vi.mocked(apiFetch).mockReset().mockImplementation(async (_path, options) => ({ data: options?.method === "POST" ? { key: "fsmod_test" } : [], error: null }) as never);
  document.body.innerHTML = "<main></main>";
  root = createRoot(document.querySelector("main")!);
  await act(async () => root.render(<AgentKeys />));
  await write("Agente");
});
afterEach(() => act(async () => root.unmount()));

test("one click creates no key: it says what the key allows, and a second button creates it", async () => {
  await click("Criar chave");
  // The second click of a double click lands on the same button, which no longer answers. Enter in the field only asks again.
  expect(button("Criar chave")!.disabled).toBe(true);
  await act(async () => document.querySelector("form")!.requestSubmit());
  expect(created()).toEqual([]);
  expect(document.querySelector("[role=alert]")!.textContent).toContain("sem esperar a sua aprovação");

  await click("Criar agora");
  expect(created()).toEqual([["/moderation/keys", JSON.stringify({ name: "Agente" })]]);
  expect(document.body.textContent).toContain("fsmod_test");
  expect(button("Criar agora")).toBeUndefined();
});

test("giving up, or changing the name, takes the question back", async () => {
  await click("Criar chave");
  await click("Cancelar");
  expect(button("Criar agora")).toBeUndefined();

  await click("Criar chave");
  await write("Outro agente");
  expect(button("Criar agora")).toBeUndefined();
  expect(created()).toEqual([]);
});
