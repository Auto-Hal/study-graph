import Link from "next/link";
import { studyUnits, type UnitProjectId } from "@/src/lib/review/units/catalog";

export default function ProjectUnitLinks({ projectId }: { projectId: UnitProjectId }) {
  const units = studyUnits.filter((unit) => unit.projectId === projectId);
  if (!units.length) return null;

  return (
    <section className="phase5-workspace-section" aria-labelledby="workspace-practice-title">
      <div className="phase5-section-heading"><h2 id="workspace-practice-title">単元練習</h2></div>
      <div className="phase5-workspace-links">
        {units.map((unit) => (
          <Link className="phase5-workspace-entry" href={`/units/${unit.id}`} prefetch={false} key={unit.id}>
            <span className="phase5-workspace-entry-main">
              <strong>{unit.title}</strong>
              <span>{unit.questionCount}問 · {unit.minutes}</span>
            </span>
            <span className="phase5-workspace-entry-arrow" aria-hidden="true">→</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
