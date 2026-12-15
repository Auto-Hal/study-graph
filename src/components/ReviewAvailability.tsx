import { Suspense } from "react";
import Link from "next/link";
import ReviewStartLink from "./ReviewStartLink";
import { getActiveStudyProjects, type StudyProjectDefinition } from "@/src/lib/projects/registry";
import { loadReviewAvailability } from "@/src/lib/review/availability";

const dateFormat = new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

type EntryProps = { project: StudyProjectDefinition; compact: boolean };

function MaterialLink({ project }: { project: StudyProjectDefinition }) {
  return (
    <Link className="phase5-secondary-action" href={project.href} prefetch aria-label={`教材を見る：${project.title}`}>
      教材を見る <span aria-hidden="true">→</span>
    </Link>
  );
}

async function ProjectReviewAvailability({ project, compact }: EntryProps) {
  const state = await loadReviewAvailability(project);
  const count = (state.due ?? 0) + (state.new ?? 0) + state.practice;
  const canStart = count > 0 || state.status === "unavailable";
  return (
    <article className="phase5-review-entry" data-review-project={project.id} data-review-status={state.status} aria-labelledby={`review-${project.id}`}>
      <div className="phase5-review-entry-summary">
        <h3 id={`review-${project.id}`}>{project.title}</h3>
        {state.status === "unavailable"
          ? <p className="phase5-context">復習予定を確認できません。時間を置いて、もう一度確認してください。</p>
          : state.status === "paused"
            ? <p className="phase5-context">新しい出題は現在準備中です。</p>
            : <p className="phase5-review-entry-counts"><span>今回：復習 {state.due}問</span><span>＋新規 {state.new}問</span></p>}
        {state.practice > 0 && <p className="phase5-context">練習 {state.practice}問 · 保存先を確認できていません</p>}
        {state.status === "ready" && count === 0 && <p className="phase5-context">今取り組める問題はありません。</p>}
        {state.nextDueAt && <p className="phase5-context">次回の復習 {dateFormat.format(new Date(state.nextDueAt))}</p>}
        {state.pausedObjectives && state.status !== "paused" && <p className="phase5-context">一部の出題は準備中です。</p>}
      </div>
      {(!compact || canStart) && (
        <div className="phase5-review-entry-actions">
          {canStart
            ? <ReviewStartLink projectTitle={project.title} href={`/review/session?project=${project.id}`} label={count > 0 ? "取り組む" : "出題を確認する"} />
            : null}
          {!compact && <MaterialLink project={project} />}
        </div>
      )}
    </article>
  );
}

function PendingProject({ project, compact }: EntryProps) {
  return (
    <article className="phase5-review-entry" aria-busy="true">
      <div><h3>{project.title}</h3><p className="phase5-context" role="status">復習予定を確認しています…</p></div>
      {!compact && <MaterialLink project={project} />}
    </article>
  );
}

export default function ReviewAvailability({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? "phase5-review-entry-list is-compact" : "phase5-review-entry-list"}>
      {getActiveStudyProjects().map((project) => (
        <Suspense key={project.id} fallback={<PendingProject project={project} compact={compact} />}>
          <ProjectReviewAvailability project={project} compact={compact} />
        </Suspense>
      ))}
    </div>
  );
}
