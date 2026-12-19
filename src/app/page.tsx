import { Experience } from "@/components/experience";
import { getMemories } from "@/lib/memories";

/** Gate → drive → handoff → memory tunnel → letter (BRIEF.md §5). The 2D version lives in Experience too. */
export default async function Home() {
  const memories = await getMemories();
  return <Experience initial={memories} />;
}
