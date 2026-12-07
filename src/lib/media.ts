/** Imagens de execução (2 quadros) dos exercícios da biblioteca. Exercícios criados por você não têm. */
export function exerciseFrames(id?: string): [string, string] | null {
  if (!id || !id.startsWith("lib-")) return null;
  const slug = id.slice(4);
  return [`/exercicios/${slug}-0.webp`, `/exercicios/${slug}-1.webp`];
}

export const youtubeSearch = (name: string) =>
  `https://www.youtube.com/results?search_query=${encodeURIComponent(`como fazer ${name} execução correta`)}`;
