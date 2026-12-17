// The knowledge file is Markdown with "## " sections. The Brand voice page edits it section by section.

export type Section = { title: string; body: string };

export function splitProfile(md: string): { head: string; sections: Section[] } {
  const parts = md.split(/\n(?=## )/);
  return {
    head: parts[0].trim(),
    sections: parts.slice(1).map((p) => {
      const [first, ...rest] = p.split("\n");
      return { title: first.replace(/^##\s*/, "").trim(), body: rest.join("\n").trim() };
    }),
  };
}

/** The file with the restaurant's own edits in place. With no edits it comes back exactly as it was. */
export function withEdits(md: string, edits: Record<string, string>) {
  if (Object.keys(edits).length === 0) return md;
  const { head, sections } = splitProfile(md);
  return `${head}\n\n${sections.map((s) => `## ${s.title}\n${edits[s.title] ?? s.body}`).join("\n\n")}\n`;
}
