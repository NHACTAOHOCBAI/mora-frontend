import type { Point } from "./trace-graph";

export const branchConditions: ReadonlyMap<string, string> = new Map([
  ["billing:scope", "Được phép dùng AI"],
  ["billing:result", "Kiểm tra hạn mức thất bại"],
  ["router:general", "Dùng kiến thức chung"],
  ["router:plan_scope", "Có kế hoạch RAG dùng được"],
  ["router:plan_fallback", "Thiếu kế hoạch dùng được"],
  ["router:route_fallback", "Phản hồi sai cấu trúc"],
  ["router:clarify", "Chủ đề chưa rõ"],
  ["plan_scope:section", "Có đề mục cần tìm"],
  ["plan_scope:page_scope", "Cần đọc theo phạm vi"],
  ["plan_scope:search", "Cần tìm chi tiết"],
  ["plan_scope:clarify", "Cần làm rõ phạm vi"],
  ["plan_scope:insufficient", "Không có nguồn phù hợp"],
  ["section:search", "Không tìm thấy đề mục"],
  ["section:read", "Đã tìm thấy đề mục"],
  ["section:clarify", "Đề mục chưa rõ"],
  ["page_scope:clarify", "Cần làm rõ phạm vi trang"],
  ["search:embedding", "Tìm qua chỉ mục hybrid"],
  ["search:keywords", "Chỉ mục không khả dụng hoặc rỗng"],
  ["read:direct", "Phạm vi đọc ngắn"],
  ["read:groups", "Cần chia nhóm trang"],
  ["evidence:follow_up", "Cần thêm căn cứ"],
  ["evidence:synthesis", "Có căn cứ để soạn"],
  ["evidence:clarify", "Cần hỏi lại người dùng"],
  ["evidence:insufficient", "Thiếu căn cứ hữu ích"],
  ["follow_up:search", "Có truy vấn bổ sung"],
  ["follow_up:section", "Có đề mục cần tìm thêm"],
  ["follow_up:page_scope", "Có phạm vi cần đọc thêm"],
  ["follow_up:clarify", "Chủ đề chưa rõ"],
  ["synthesis:verify", "Đã soạn câu trả lời"],
  ["synthesis:insufficient", "Không đủ thông tin để trả lời"],
  ["verify:evaluate", "Trích dẫn hợp lệ"],
  ["verify:synthesis", "Trích dẫn sai, còn lần thử"],
  ["verify:insufficient", "Trích dẫn sai, hết lần thử"],
  ["evaluate:synthesis", "Kiểm định chưa đạt, còn lần thử"],
  ["evaluate:insufficient", "Kiểm định chưa đạt, hết lần thử"],
  ["evaluate:usage", "Qua kiểm định"],
]);

const reasonLabels: ReadonlyMap<string, string> = new Map([
  ["WITHIN_QUOTA", "Còn hạn mức"],
  ["ADMIN_OWNER_EXEMPT", "Chủ Space là admin"],
  ["NO_OWNER", "Space không có chủ sở hữu"],
  ["QUOTA_EXCEEDED", "Đã hết hạn mức"],
  ["invalid_plan", "Phản hồi sai cấu trúc"],
  ["missing_or_invalid_plan", "Thiếu kế hoạch dùng được"],
  ["index_empty", "Chỉ mục không có kết quả"],
  ["index_unavailable", "Chỉ mục không khả dụng"],
  ["ambiguous_subject", "Chủ đề chưa rõ"],
  ["ambiguous_heading", "Đề mục chưa rõ"],
  ["heading_not_found", "Không tìm thấy đề mục"],
  ["document_outside_scope", "Tệp nằm ngoài phạm vi"],
  ["additional_evidence_needed", "Cần thêm căn cứ"],
  ["insufficient_context", "Không đủ thông tin để trả lời"],
  ["invalid_citations", "Trích dẫn chưa hợp lệ"],
  ["evaluation_rejected", "Kiểm định chưa đạt"],
]);

const overviewBranches = new Set([
  "router:general", "router:plan_scope", "router:plan_fallback",
  "search:keywords", "evidence:follow_up", "verify:evaluate",
]);

export function branchLabelVisible(key: string, from: string, selected: string | null,
  overview: boolean, observed: boolean) {
  if (selected && from !== selected) return false;
  return overview ? !!selected || overviewBranches.has(key) : observed;
}

export function reasonLabel(reason: string) {
  return reasonLabels.get(reason) ?? reason;
}

type Rect = { x: number; y: number; width: number; height: number };

export function placeBranchLabel(points: Point[], text: string, obstacles: Rect[], width: number, height: number) {
  const labelWidth = text.length * 7 + 14;
  const labelHeight = 20;
  const segments = points.slice(1).map((end, i) => {
    const start = points[i];
    return { start, end, length: Math.abs(end.x - start.x) + Math.abs(end.y - start.y) };
  }).sort((a, b) => b.length - a.length);
  for (const { start, end, length } of segments) {
    const alongEdge = start.y === end.y ? labelWidth : labelHeight;
    if (length < alongEdge + 12) continue;
    const x = (start.x + end.x - labelWidth) / 2;
    const y = (start.y + end.y - labelHeight) / 2;
    const right = x + labelWidth, bottom = y + labelHeight;
    if (x < 0 || y < 0 || right > width || bottom > height) continue;
    if (obstacles.some(rect => right + 3 > rect.x && bottom + 3 > rect.y
      && x - 3 < rect.x + rect.width && y - 3 < rect.y + rect.height)) continue;
    return { x, y, width: labelWidth, height: labelHeight };
  }
  return undefined;
}
