import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("@/lib/data", () => ({
  getProfile: vi.fn().mockResolvedValue({
    name: "Krithish Suvarna",
    tagline: "DevOps & Full-Stack Engineer",
    eyebrow: "DevOps & Full-Stack",
    heroIntro: "Building reliable automation.",
    intro: "Building reliable automation.",
    aboutMarkdown: "About text",
    email: "test@example.com",
    socials: [],
    contactBlurb: "Reach out anytime.",
  }),
  getProjects: vi.fn().mockResolvedValue([]),
  getExperience: vi.fn().mockResolvedValue([]),
  getSkills: vi.fn().mockResolvedValue([]),
  getEducation: vi.fn().mockResolvedValue([]),
  getLatestPosts: vi.fn().mockResolvedValue([]),
  getFeatureFlags: vi.fn().mockResolvedValue({
    blog: false,
    resumeDownload: false,
    contactForm: true,
    caseStudies: false,
  }),
}));

// Stub Nav and Footer to keep the home page smoke test focused and free of router context
vi.mock("@/components/Nav", () => ({
  default: () => <nav data-testid="nav">Nav</nav>,
}));
vi.mock("@/components/Footer", () => ({
  default: () => <footer data-testid="footer">Footer</footer>,
}));

import Home from "@/app/page";

describe("Home page", () => {
  it("renders the portfolio owner name and contact section", async () => {
    const ui = await Home();
    render(ui);

    expect(screen.getByText("Krithish Suvarna")).toBeTruthy();
    expect(screen.getByText("Get in touch")).toBeTruthy();
  });
});
