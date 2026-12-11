import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import cases from "../../docs/llm-eval-cases.json";
import { classes } from "../../lib/fixture";
import { match } from "../../lib/match";
import { scoreAnswer } from "../../scripts/eval-score.mjs";

describe("10 заранее заданных проверок консультанта в fixture-режиме", () => {
  beforeEach(() => vi.stubEnv("LLM_MODE", "fixture"));
  afterEach(() => vi.unstubAllEnvs());
  it.each(cases)("$id · $criterion", async (item) => {
    const data = await match(item.query, classes);
    expect(scoreAnswer(item, data, classes, "fixture")).toEqual([]);
  });
});
