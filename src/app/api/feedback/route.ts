import { NextRequest, NextResponse } from "next/server";

const LABEL_MAP: Record<string, string> = {
  bug: "bug",
  feature: "enhancement",
  question: "question",
  other: "feedback",
};

const ALLOWED_MIME: Set<string> = new Set([
  "image/png", "image/jpeg", "image/gif", "image/webp", "application/pdf",
]);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB base64 ≈ ~3.75 MB raw

/** Upload a file to the repo and return the public raw URL. */
async function uploadAttachment(
  token: string,
  repo: string,
  filename: string,
  base64: string,
): Promise<string | null> {
  // Sanitise filename: keep only alphanumeric, dashes, dots
  const safe = filename.replace(/[^a-zA-Z0-9.\-_]/g, "_").slice(0, 80);
  const ts = Date.now();
  const path = `feedback-attachments/${ts}-${safe}`;

  const res = await fetch(
    `https://api.github.com/repos/${repo}/contents/${path}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        message: `feedback attachment: ${safe}`,
        content: base64,
      }),
    },
  );

  if (!res.ok) {
    console.error("[Feedback] Attachment upload failed:", res.status, await res.text());
    return null;
  }

  const data = await res.json();
  return data.content?.download_url ?? null;
}

export async function POST(req: NextRequest) {
  const token = process.env.GITHUB_TOKEN;
  const repo = process.env.GITHUB_REPO;

  if (!token || !repo) {
    return NextResponse.json(
      { error: "Feedback system not configured" },
      { status: 500 },
    );
  }

  let body: {
    type: string;
    title: string;
    description: string;
    email?: string;
    attachment?: { name: string; data: string; type: string };
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { type, title, description, email, attachment } = body;
  if (!title?.trim() || !description?.trim()) {
    return NextResponse.json({ error: "Title and description are required" }, { status: 400 });
  }

  // Validate attachment if provided
  if (attachment) {
    if (!ALLOWED_MIME.has(attachment.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    // base64 length ≈ 4/3 of raw size
    if (attachment.data.length > MAX_FILE_SIZE * 1.4) {
      return NextResponse.json({ error: "File too large (max 5 MB)" }, { status: 400 });
    }
  }

  // Upload attachment first (if any)
  let attachmentUrl: string | null = null;
  if (attachment?.data && attachment?.name) {
    attachmentUrl = await uploadAttachment(token, repo, attachment.name, attachment.data);
  }

  // Build the issue body
  const isImage = attachment?.type?.startsWith("image/");
  const issueBody = [
    `**Type:** ${type || "other"}`,
    email ? `**Contact:** ${email}` : null,
    "",
    "---",
    "",
    description.trim(),
    attachmentUrl
      ? `\n\n### Attachment\n${isImage ? `![screenshot](${attachmentUrl})` : `[${attachment?.name}](${attachmentUrl})`}`
      : null,
    "",
    "---",
    `*Submitted from CashCurve app at ${new Date().toISOString()}*`,
  ]
    .filter(Boolean)
    .join("\n");

  const label = LABEL_MAP[type] || "feedback";

  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "Content-Type": "application/json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        title: `[${type?.toUpperCase() || "FEEDBACK"}] ${title.trim()}`,
        body: issueBody,
        labels: [label],
      }),
    });

    if (!res.ok) {
      const err = await res.text();
      console.error("[Feedback] GitHub API error:", res.status, err);
      return NextResponse.json(
        { error: "Could not submit feedback. Please try again." },
        { status: 502 },
      );
    }

    const data = await res.json();
    return NextResponse.json({ success: true, issueNumber: data.number });
  } catch (e) {
    console.error("[Feedback] Network error:", e);
    return NextResponse.json(
      { error: "Could not reach GitHub. Please try again." },
      { status: 502 },
    );
  }
}
