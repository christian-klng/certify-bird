/**
 * Gliedert den Beschreibungstext eines Zertifikats für die Anzeige. Der Text
 * ist reiner Text ohne Auszeichnung; erkannt wird nur, was Anbieter von sich
 * aus so schreiben:
 * - eine Zeile ganz in Großbuchstaben (ohne Ziffern) als Zwischenüberschrift,
 * - Zeilen mit "1." oder "1)" als nummerierte Liste,
 * - Zeilen mit "-", "–", "•" oder "*" als Aufzählung.
 * Alles andere bleibt Absatz; Leerzeilen trennen Absätze.
 */
export type DescriptionBlock =
  | { kind: "heading"; text: string }
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] };

const ORDERED_ITEM = /^\d{1,3}[.)]\s+(.*)$/;
const BULLET_ITEM = /^[-–•*]\s+(.*)$/;

function isHeading(line: string): boolean {
  if (line.length > 60 || /[\d.:;!?]$/.test(line) || /\d/.test(line)) return false;
  const letters = line.match(/\p{L}/gu) ?? [];
  return letters.length >= 3 && !/\p{Ll}/u.test(line);
}

export function parseDescription(text: string): DescriptionBlock[] {
  const blocks: DescriptionBlock[] = [];
  let paragraph: string[] = [];

  const closeParagraph = () => {
    if (paragraph.length > 0) blocks.push({ kind: "paragraph", text: paragraph.join("\n") });
    paragraph = [];
  };

  for (const raw of text.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    if (line === "") {
      closeParagraph();
      continue;
    }

    const ordered = ORDERED_ITEM.exec(line);
    const bullet = ordered ? null : BULLET_ITEM.exec(line);
    if (ordered || bullet) {
      closeParagraph();
      const item = (ordered ?? bullet)![1];
      const last = blocks.at(-1);
      if (last?.kind === "list" && last.ordered === Boolean(ordered)) last.items.push(item);
      else blocks.push({ kind: "list", ordered: Boolean(ordered), items: [item] });
      continue;
    }

    if (isHeading(line)) {
      closeParagraph();
      blocks.push({ kind: "heading", text: line });
      continue;
    }

    // Eine Zeile direkt nach einer Liste ohne Leerzeile beginnt einen neuen Absatz.
    paragraph.push(line);
  }
  closeParagraph();
  return blocks;
}
