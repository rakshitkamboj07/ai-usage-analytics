import { apiClient } from "./apiClient"
import { isPreviewEnabled } from "./previewSession"

export type Member = {
  name: string | null
  department: string | null
}

function valid(v: unknown): v is Member {

  if (!v || typeof v !== "object") {
    return false
  }

  const row = v as Partial<Member>

  return (
    (row.name === null ||
      typeof row.name === "string") &&
    (row.department === null ||
      typeof row.department === "string")
  )
}

export async function loadMembers(
  signal: AbortSignal,
): Promise<Member[]> {

  if (isPreviewEnabled()) {
    throw new Error("Administrator sign-in required")
  }

  const { data } = await apiClient.get(
    "/copilot-studio/members",
    { signal },
  )

  if (!Array.isArray(data) || !data.every(valid)) {
    throw new Error("Invalid employee directory response")
  }

  return data
}
