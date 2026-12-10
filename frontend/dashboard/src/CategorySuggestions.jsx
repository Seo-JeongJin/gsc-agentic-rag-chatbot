import { useEffect, useState } from "react";
import {
  analyzeCategorySuggestions,
  approveCategorySuggestion,
  getCategorySuggestions,
  rejectCategorySuggestion,
} from "./api.js";

const STATUS_MESSAGES = {
  insufficient_data: (r) =>
    `아직 "기타"로 분류된 질문이 ${r.count}건뿐입니다(최소 ${r.required}건부터 확인 가능).`,
  no_pattern: (r) => `"기타" 질문 ${r.checked_count}건을 확인했지만, 반복되는 진짜 주제는 찾지 못했습니다.`,
  already_proposed: (r) => `"${r.proposed_name}" 제안이 이미 대기 중입니다.`,
  already_category: (r) => `"${r.proposed_name}"는 이미 승인되어 사용 중인 카테고리입니다.`,
  // 한 번 거절한 이름은 다시 제안하지 않음(백엔드 batch_analysis.py, 2026-10-28 결정)
  already_rejected: (r) => `"${r.proposed_name}"는 이전에 거절한 제안이라 다시 제안하지 않습니다.`,
  proposed: () => "새 카테고리 제안이 생겼습니다 — 아래에서 확인해 주세요.",
};

export default function CategorySuggestions() {
  const [pending, setPending] = useState(null);
  const [loading, setLoading] = useState(false);
  const [resultMessage, setResultMessage] = useState(null);

  const refresh = () => getCategorySuggestions().then(setPending);

  useEffect(() => {
    refresh();
  }, []);

  const handleAnalyze = async () => {
    setLoading(true);
    setResultMessage(null);
    try {
      const result = await analyzeCategorySuggestions();
      setResultMessage(STATUS_MESSAGES[result.status]?.(result) ?? "");
      await refresh();
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (id) => {
    await approveCategorySuggestion(id);
    await refresh();
  };

  const handleReject = async (id) => {
    await rejectCategorySuggestion(id);
    await refresh();
  };

  return (
    <section className="card">
      <header className="card-header">
        <div>
          <h2 className="card-title">
            새 카테고리 제안
            {pending?.length > 0 && <span className="count-badge">{pending.length}</span>}
          </h2>
          <p className="card-desc">"기타"로 분류된 질문에서 반복되는 주제를 찾아 새 카테고리를 제안합니다. 승인해야만 반영됩니다.</p>
        </div>
        <button className="btn" onClick={handleAnalyze} disabled={loading}>
          {loading ? "확인 중..." : "제안 확인하기"}
        </button>
      </header>

      {resultMessage && <p className="callout">{resultMessage}</p>}

      {pending === null ? null : pending.length === 0 ? (
        <p className="muted">대기 중인 제안이 없습니다.</p>
      ) : (
        <div className="proposal-list">
          {pending.map((p) => (
            <div key={p.id} className="proposal">
              <div className="proposal-body">
                <div className="proposal-name">
                  {p.proposed_name}
                  <span className="muted proposal-count">관련 질문 {p.related_question_count}건</span>
                </div>
                {p.sample_questions?.reason && <p className="proposal-reason">{p.sample_questions.reason}</p>}
                {p.sample_questions?.questions?.length > 0 && (
                  <ul className="proposal-samples">
                    {p.sample_questions.questions.slice(0, 3).map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="proposal-actions">
                <button className="btn btn-primary" onClick={() => handleApprove(p.id)}>
                  승인
                </button>
                <button className="btn" onClick={() => handleReject(p.id)}>
                  거절
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
