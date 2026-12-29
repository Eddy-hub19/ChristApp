import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PEOPLE } from "./catalog";
import { parseRef } from "./refs";
import type { PersonData, PersonText } from "./types";

const dir = fileURLToPath(new URL("./people", import.meta.url));
const read = <T>(id: string, file: string) => JSON.parse(readFileSync(`${dir}/${id}/${file}.json`, "utf8")) as T;
const SECTIONS = ["biography", "context", "family", "timeline", "character", "lessons", "related", "passages", "quiz"] as const;
const KINDS = ["scripture", "history", "tradition", "interpretation"];

function refsOf(d: PersonData): string[] {
  const lists = [d.biography, d.context, d.family, d.timeline, d.character, d.lessons, d.related].flat();
  return [...(d.meaning?.refs ?? []), ...lists.flatMap((x) => x.refs), ...d.passages.map((p) => p.ref), ...d.quiz.map((q) => q.ref)];
}

it("catalog ids are unique, stable slugs and match the folders", () => {
  const ids = PEOPLE.map((p) => p.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const id of ids) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  expect(readdirSync(dir).sort()).toEqual([...ids].sort());
});

describe.each(PEOPLE.map((p) => p.id))("%s", (id) => {
  const data = () => read<PersonData>(id, "data");

  it("has complete sections and a 5-10 question quiz", () => {
    expect(existsSync(`${dir}/${id}/data.json`)).toBe(true);
    const d = data();
    expect(d.biography.length).toBeGreaterThanOrEqual(4);
    expect(d.timeline.length).toBeGreaterThanOrEqual(6);
    expect(d.timeline.filter((e) => e.key).length).toBeGreaterThanOrEqual(3);
    expect(d.context.length).toBeGreaterThanOrEqual(2);
    expect(d.character.length).toBeGreaterThanOrEqual(3);
    expect(d.lessons.length).toBeGreaterThanOrEqual(3);
    expect(d.passages.length).toBeGreaterThanOrEqual(4);
    expect(d.related.length).toBeGreaterThanOrEqual(2);
    expect(d.quiz.length).toBeGreaterThanOrEqual(5);
    expect(d.quiz.length).toBeLessThanOrEqual(10);
    for (const q of d.quiz) expect([0, 1, 2, 3]).toContain(q.answer);
    for (const x of [...d.context, ...d.character]) expect(KINDS).toContain(x.kind);
    for (const r of d.related) expect(r.id).not.toBe(id);
    // события хронологии без ссылки на Писание не бывает
    for (const e of d.timeline) expect(e.refs.length).toBeGreaterThan(0);
  });

  it("uses well-formed references", () => {
    for (const ref of refsOf(data())) {
      expect(parseRef(ref), ref).not.toBeNull();
      // нумерация псалмов различается между переводами
      expect(ref.startsWith("PSA"), ref).toBe(false);
    }
  });

  it.each(["ru", "ua", "en"])("has a full %s text", (lang) => {
    const d = data();
    const t = read<PersonText>(id, lang);
    expect(t.summary.length).toBeGreaterThan(80);
    expect(t.meaning === null).toBe(d.meaning === null);
    for (const s of SECTIONS) {
      expect(Object.keys(t[s]).sort(), s).toEqual(d[s].map((x) => x.id).sort());
      for (const [key, value] of Object.entries(t[s])) for (const v of Object.values(value).flat()) expect(String(v).trim().length, `${s}.${key}`).toBeGreaterThan(0);
    }
    for (const q of d.quiz) expect(new Set(t.quiz[q.id].options).size).toBe(4);
  });
});
