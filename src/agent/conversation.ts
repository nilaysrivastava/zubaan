// Private values stay in the browser when asking the model to phrase a verified answer.
export function maskReply(text: string, names: string[] = []) {
  const values: string[] = [];
  let masked = text;
  for (const name of [...new Set(names)]
    .filter((n) => n.trim().length > 1)
    .sort((a, b) => b.length - a.length)) {
    masked = masked.split(name).join(`[[NAME_${values.push(name) - 1}]]`);
  }
  // Reserve names first, then protect currency, numeric dates and all remaining numbers.
  masked = masked.replace(
    /\[\[NAME_(\d+)\]\]|(?:₹\s*)?\d[\d,.]*(?:-\d+)*(?:\s*(?:am|pm))?/gi,
    (match, index) => {
      const value = index !== undefined ? values[Number(index)] : match;
      const id = values.push(value) - 1;
      return `[[F${id}]]`;
    },
  );
  return {
    text: masked,
    restore: (reply: string) =>
      reply.replace(/\[\[F(\d+)\]\]/g, (_m, id) => values[Number(id)] ?? ""),
  };
}
export function recentContext(history: { who: string; text: string }[]) {
  return history
    .slice(-6)
    .filter((h) => h.who === "You" || h.who === "Zubaan")
    .map((h) => ({
      who: h.who as "You" | "Zubaan",
      text: h.text.slice(0, 400),
    }));
}
