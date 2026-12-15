import Link from "next/link";
import AppHeader from "@/src/components/AppHeader";
import PrimaryNav from "@/src/components/PrimaryNav";
import ReviewAvailability from "@/src/components/ReviewAvailability";
import { getActiveStudyProjects } from "@/src/lib/projects/registry";

export const dynamic = "force-dynamic";

export default function Home() {
  return (
    <main className="phase5-shell phase5-entry-shell">
      <AppHeader />
      <section className="phase5-page-heading"><div><p className="phase5-eyebrow">今日の学習</p><h1 className="phase5-page-title">今日</h1><p className="phase5-context">科目を選んで、ひと区切り。</p></div></section>
      <section className="phase5-section" aria-labelledby="today-review-title">
        <div className="phase5-section-heading"><h2 id="today-review-title">今日取り組む</h2><Link href="/review" prefetch>復習メニュー</Link></div>
        <ReviewAvailability compact />
        <p className="phase5-context">問題数は1回分の予定です。開始時に最新の状況を確認します。</p>
      </section>
      <section className="phase5-section" aria-labelledby="lecture-list-title">
        <div className="phase5-section-heading"><h2 id="lecture-list-title">講義一覧</h2><Link href="/projects" prefetch>教材を見る</Link></div>
        <div className="phase5-row-list">{getActiveStudyProjects().map((project) => (
          <Link className="phase5-row" href={`${project.href}/lectures`} aria-label={`${project.title}の講義一覧`} key={project.id}><span className="phase5-row-main"><span className="phase5-row-title">{project.title}</span><span className="phase5-row-meta">{project.context}</span></span><span className="phase5-row-arrow" aria-hidden="true">→</span></Link>
        ))}</div>
      </section>
      <section className="phase5-section"><div className="phase5-section-heading"><h2>学習の振り返り</h2><Link href="/history">学習履歴を見る</Link></div><p className="phase5-context">保存した回答と自己評価を、科目や単元ごとに見返せます。</p></section>
      <PrimaryNav active="today" />
    </main>
  );
}
