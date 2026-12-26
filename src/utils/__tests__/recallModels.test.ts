import { describe, expect, it } from "vitest";
import { recallModelNames } from "@/utils/recallModels";

describe("recallModelNames", () => {
  it.each([
    ["Transit 250", ["Transit 250", "Transit"]],
    ["ProMaster 2500", ["ProMaster 2500", "ProMaster"]],
    ["EDV 700", ["EDV 700", "EDV"]],
    ["Silverado 2500 HD", ["Silverado 2500 HD", "Silverado 2500", "Silverado"]],
    ["F-250", ["F-250", "F-250 SD"]],
    ["F-350 Super Duty", ["F-350 Super Duty", "F-350", "F-350 SD"]],
  ])("tries %s without its weight class", (model, names) => {
    expect(recallModelNames(model)).toEqual(names);
  });

  it.each(["F-150", "Civic", "Model 3", "2500", "RZR 900", "Yukon"])("leaves %s alone", (model) => {
    expect(recallModelNames(model)).toEqual([model]);
  });
});
