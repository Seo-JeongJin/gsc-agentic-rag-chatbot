import { useEffect, useState } from "react";
import { analyze, getLatestInsight, getQuestions } from "./api.js";
import CategorySuggestions from "./CategorySuggestions.jsx";

const RECENT_FAILED_COUNT = 5; // 요약 아래에 보여줄 "최근 답변 못한 질문" 개수 — 요약의 근거를 바로 확인하는 용도라 몇 개면 충분

/** LLM 요약(한 문단)을 문장 단위 항목으로 — 글 덩어리 대신 한 줄씩 읽히게. 프롬프트는 그대로 두고 화면에서만 나눔. */
function splitSentences(text) {
  return (text ?? "")
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 목록용 짧은 날짜 "12-10" */
function shortDate(iso) {
  const d = new Date(iso);
  return `${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function Analysis() {
  const [insight, setInsight] = useState(null);
  const [checked, setChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recentFailed, setRecentFailed] = useState([]);

  useEffect(() => {
    getLatestInsight()
      .then(setInsight)
      .finally(() => setChecked(true));
    // 기존 질문 로그 API를 그대로 씀(답변 못한 질문만, 최신순) — 백엔드는 안 바꿈
    getQuestions({ limit: RECENT_FAILED_COUNT, offset: 0, needs_review: "true" }).then(setRecentFailed);
  }, []);

  const handleAnalyze = async () => {
    setLoading(true);
    try {
      setInsight(await analyze());
    } finally {
      setLoading(false);
    }
  };

  // 한 번에 분석하는 양(50건)을 넘으면 나머지는 다음 클릭 때 이어서 분석됨(백엔드 analysis_service.py).
  // remaining_count가 없는 예전 분석 결과는 0으로 취급해서 안내를 안 띄움.
  const remaining = insight?.content.remaining_count ?? 0;

  return (
    // 로그 분석과 카테고리 제안은 서로 다른 기능이라 카드 두 개로 나눔(전엔 제목 없이 위아래로 이어져 구분이 안 됐음)
    <div className="card-stack">
      <section className="card">
        <header className="card-header">
          <div>
            <h2 className="card-title">답변 못한 질문 분석</h2>
            <p className="card-desc">챗봇이 답하지 못한 질문을 LLM이 모아 보고, 어떤 문서를 보강하면 좋을지 요약합니다.</p>
          </div>
          <button className="btn btn-primary" onClick={handleAnalyze} disabled={loading}>
            {loading ? "분석 중..." : "로그 분석하기"}
          </button>
        </header>

        {!checked ? null : insight ? (
          <>
            {/* 건수는 문장 대신 숫자 카드로 — 한눈에 규모가 보이게.
                based_on_count = 지금까지 쌓인 답변 못한 질문 전체, new_since_last_count = 이번 분석에서 LLM에 넣은 수
                (analysis_service._save_insight). 처음엔 "분석한 질문"/"새로 추가"로 잘못 붙였다가 12-10 바로잡음. */}}
            <div className="mini-stats">
              <div className="mini-stat">
                <div className="mini-stat-value">{insight.content.based_on_count}</div>
                <div className="mini-stat-label">답변 못한 질문 (누적)</div>
              </div>
              <div className="mini-stat">
                <div className="mini-stat-value">{insight.content.new_since_last_count}</div>
                <div className="mini-stat-label">이번에 분석한 질문</div>
              </div>
              <div className={`mini-stat ${remaining > 0 ? "mini-stat-warn" : ""}`}>
                <div className="mini-stat-value">{remaining}</div>
                <div className="mini-stat-label">아직 분석 안 한 질문</div>
              </div>
            </div>

            <h3 className="section-label">요약</h3>
            <ul className="summary-list">
              {splitSentences(insight.content.summary).map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
            <p className="card-meta">
              {new Date(insight.generated_at).toLocaleString("ko-KR")} 분석
              {insight.cached ? " · 새 질문이 없어 이전 결과를 그대로 보여줍니다" : ""}
            </p>
            {remaining > 0 && (
              <p className="callout">"로그 분석하기"를 다시 누르면 남은 {remaining}건을 이어서 분석합니다.</p>
            )}
          </>
        ) : (
          <p className="muted">아직 분석한 적이 없습니다. "로그 분석하기"를 눌러 시작하세요.</p>
        )}

        {recentFailed.length > 0 && (
          <>
            <h3 className="section-label">최근 답변 못한 질문</h3>
            <ul className="recent-list">
              {recentFailed.map((q) => (
                <li key={q.id}>
                  <span className="recent-text">{q.question_text}</span>
                  <span className="cell-mono">{shortDate(q.created_at)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <CategorySuggestions />
    </div>
  );
}
