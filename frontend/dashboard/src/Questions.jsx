import { useEffect, useState } from "react";
import { getQuestions } from "./api.js";

const PAGE_SIZE = 20;
const FILTERS = [
  { key: "all", label: "전체" },
  { key: "true", label: "답변 못한 질문" },
  { key: "false", label: "답변 성공" },
];

// 검토 사유 코드 → 관리자가 읽을 말(백엔드 analysis_service.REVIEW_REASON_LABELS와 같은 뜻)
const REVIEW_REASONS = {
  insufficient_info: "문서에서 답을 찾지 못함",
  guardrail_failed: "답변 검토에서 근거 불충분",
};

/** 목록에 보일 짧은 시각 "12-10 14:02" — 전체 날짜·초까지 쓰면 칸이 넓어져서. 펼친 화면엔 전체 시각을 보여줌. */
function shortTime(iso) {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 위젯 평가(👍=5, 👎=1, 없으면 null)를 아이콘으로. */
function ratingIcon(rating) {
  if (rating == null) return <span className="muted">–</span>;
  return rating >= 4 ? "👍" : "👎";
}

/** 답변 본문을 읽기 좋게: 빈 줄 기준 문단, 줄바꿈 유지, **굵게**만 실제 굵게.
 *  HTML로 넣지 않고(dangerouslySetInnerHTML 안 씀) 글자 조각으로 나눠서 — 답변에 섞인 태그가 실행되지 않게. */
function AnswerText({ text }) {
  if (!text) return <span className="muted">(답변 없음)</span>;
  return text.split(/\n{2,}/).map((para, i) => (
    <p key={i} className="answer-para">
      {para.split(/(\*\*[^*]+\*\*)/g).map((seg, j) =>
        seg.startsWith("**") && seg.endsWith("**") ? <strong key={j}>{seg.slice(2, -2)}</strong> : seg
      )}
    </p>
  ));
}

export default function Questions() {
  const [filter, setFilter] = useState("all");
  const [offset, setOffset] = useState(0);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState(null); // 펼친 질문 하나(답변은 펼쳤을 때만 보여서 목록이 짧게 유지됨)

  useEffect(() => {
    setLoading(true);
    setOpenId(null);
    const params = { limit: PAGE_SIZE, offset };
    if (filter !== "all") params.needs_review = filter;
    getQuestions(params)
      .then(setRows)
      .finally(() => setLoading(false));
  }, [filter, offset]);

  return (
    <div>
      <div className="toolbar">
        <div className="segmented">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              className={filter === f.key ? "active" : ""}
              onClick={() => {
                setFilter(f.key);
                setOffset(0);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        {rows.length > 0 && (
          <span className="muted toolbar-count">
            {offset + 1}–{offset + rows.length}번째 · 최신순
          </span>
        )}
      </div>

      {loading ? (
        <p className="muted">불러오는 중...</p>
      ) : rows.length === 0 ? (
        <p className="muted">해당하는 질문이 없습니다.</p>
      ) : (
        <div className="qlist">
          <div className="qrow qhead">
            <span>상태</span>
            <span>질문</span>
            <span>카테고리</span>
            <span>평가</span>
            <span>시각</span>
          </div>
          {rows.map((r) => {
            const open = openId === r.id;
            return (
              <div key={r.id} className={`qitem ${open ? "open" : ""}`}>
                <button className="qrow" onClick={() => setOpenId(open ? null : r.id)} aria-expanded={open}>
                  <span>
                    {r.needs_review ? (
                      <span className="pill pill-warn">답변 못함</span>
                    ) : (
                      <span className="pill pill-ok">정상</span>
                    )}
                  </span>
                  <span className="qtext">{r.question_text}</span>
                  <span className="qcat">
                    {r.category_major ? (
                      <>
                        {r.category_major} <span className="muted">› {r.category_minor}</span>
                      </>
                    ) : (
                      <span className="muted">분류 전</span>
                    )}
                  </span>
                  <span>{ratingIcon(r.user_rating)}</span>
                  <span className="cell-mono">{shortTime(r.created_at)}</span>
                </button>

                {open && (
                  <div className="qdetail">
                    <div className="qdetail-label">질문</div>
                    <p className="qdetail-question">{r.question_text}</p>
                    <div className="qdetail-label">답변</div>
                    <div className="qdetail-answer">
                      <AnswerText text={r.answer_text} />
                    </div>
                    <div className="qdetail-meta">
                      {r.needs_review && (
                        <span className="pill pill-warn">
                          {REVIEW_REASONS[r.review_reason] ?? r.review_reason ?? "검토 필요"}
                        </span>
                      )}
                      <span>문서 검색 {r.tool_call_count ?? 0}회</span>
                      <span>{new Date(r.created_at).toLocaleString("ko-KR")}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="pager">
        <button className="btn" onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))} disabled={offset === 0}>
          ← 이전
        </button>
        <button className="btn" onClick={() => setOffset(offset + PAGE_SIZE)} disabled={rows.length < PAGE_SIZE}>
          다음 →
        </button>
      </div>
    </div>
  );
}
