import { describe, expect, it } from "vitest";
import { buildAiImageInputs } from "./intake-summary";

describe("worker ai intake summary helpers", () => {
  it("includes only image media with signed read URLs and caps the list", () => {
    const media = [
      {
        category: "damage_photo",
        caption: null,
        fileType: "image/jpeg",
        createdAt: new Date(),
        readUrl: "https://signed/1",
      },
      {
        category: "damage_photo",
        caption: null,
        fileType: "image/png",
        createdAt: new Date(),
        readUrl: "https://signed/2",
      },
      {
        category: "estimate_doc",
        caption: null,
        fileType: "application/pdf",
        createdAt: new Date(),
      },
      {
        category: "progress_photo",
        caption: null,
        fileType: "image/webp",
        createdAt: new Date(),
        readUrl: "https://signed/3",
      },
      {
        category: "progress_photo",
        caption: null,
        fileType: "image/jpeg",
        createdAt: new Date(),
        readUrl: "https://signed/4",
      },
      {
        category: "progress_photo",
        caption: null,
        fileType: "image/jpeg",
        createdAt: new Date(),
        readUrl: "https://signed/5",
      },
      {
        category: "progress_photo",
        caption: null,
        fileType: "image/jpeg",
        createdAt: new Date(),
        readUrl: "https://signed/6",
      },
      {
        category: "progress_photo",
        caption: null,
        fileType: "image/jpeg",
        createdAt: new Date(),
        readUrl: "https://signed/7",
      },
    ] as const;

    expect(buildAiImageInputs(media)).toEqual([
      { type: "input_image", image_url: "https://signed/1", detail: "low" },
      { type: "input_image", image_url: "https://signed/2", detail: "low" },
      { type: "input_image", image_url: "https://signed/3", detail: "low" },
      { type: "input_image", image_url: "https://signed/4", detail: "low" },
      { type: "input_image", image_url: "https://signed/5", detail: "low" },
      { type: "input_image", image_url: "https://signed/6", detail: "low" },
    ]);
  });
});
