export const COPILOT_STUDIO_SECTIONS = [
  {
    id: "overview",
    label: "Overview",
  },
  {
    id: "agents",
    label: "Agent Analytics",
  },
  {
    id: "engagement",
    label: "Adoption & Engagement",
  },
  {
    id: "users",
    label: "Users & Departments",
  },
  {
    id: "seat-optimization",
    label: "Seat Optimization",
  },
  {
    id: "token-cost-centre",
    label: "Token & Cost Centre",
  },
] as const;

export type CopilotStudioSection =
  (typeof COPILOT_STUDIO_SECTIONS)[number]["id"];

export function resolveCopilotStudioSection(
  search: string,
): CopilotStudioSection {
  const requestedSection =
    new URLSearchParams(search).get("section");

  return (
    COPILOT_STUDIO_SECTIONS.find(
      (section) =>
        section.id === requestedSection,
    )?.id ?? "overview"
  );
}

export function getCopilotStudioSectionPath(
  basePath: string,
  section: CopilotStudioSection,
): string {
  if (section === "overview") {
    return basePath;
  }

  return `${basePath}?section=${encodeURIComponent(section)}`;
}

