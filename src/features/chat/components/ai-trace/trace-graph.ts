export const traceGroups = [
  { title: "Tiếp nhận", steps: [
    ["receive", "Nhận câu hỏi"], ["billing", "Kiểm tra hạn mức"], ["scope", "Phạm vi Space"],
    ["dispatch", "Gửi sang AI"], ["pipeline", "Điều phối AI"], ["runtime_config", "Nạp cấu hình AI"],
  ] },
  { title: "Định tuyến", steps: [
    ["router", "Router"], ["route_model", "Model định tuyến"], ["route_fallback", "Định tuyến dự phòng"],
    ["general", "Soạn kiến thức chung"], ["plan", "Kế hoạch RAG"],
    ["plan_fallback", "Tạo kế hoạch dự phòng"], ["legacy", "Truy xuất · Luồng cũ"],
  ] },
  { title: "Tìm theo truy vấn", steps: [
    ["search", "Tìm theo truy vấn"], ["rewrite", "Chuẩn bị truy vấn · Luồng cũ"], ["hybrid", "Hybrid search"],
    ["embedding", "Embedding"], ["dense", "Dense · Qdrant"], ["bm25", "Từ khóa · BM25"],
    ["rrf", "Hợp nhất RRF"], ["rerank", "Xếp hạng lại"], ["pick", "Chọn đoạn"], ["keywords", "Từ khóa · Markdown"],
    ["legacy_pages", "Dùng văn bản theo trang · Luồng cũ"],
  ] },
  { title: "Đọc và gom căn cứ", steps: [
    ["plan_scope", "Kiểm tra phạm vi"], ["section", "Định vị đề mục"], ["page_scope", "Chọn trang"],
    ["read", "Đọc theo phạm vi"], ["direct", "Đọc trực tiếp"], ["groups", "Chia nhóm trang"],
    ["extract", "Trích xuất nhóm"], ["source_check", "Xác minh đoạn nguồn"],
    ["evidence", "Đánh giá căn cứ"], ["follow_up", "Lập vòng tìm tiếp"], ["round_start", "Bắt đầu vòng hai"],
    ["budget", "Giới hạn truy xuất"],
  ] },
  { title: "Soạn và kiểm định", steps: [
    ["synthesis", "Soạn theo nguồn"], ["verify", "Xác minh trích dẫn"], ["evaluate", "Evaluator"],
    ["retry", "Soạn lại"], ["clarify", "Hỏi lại"], ["insufficient", "Thiếu căn cứ"],
  ] },
  { title: "Kết quả", steps: [
    ["ai_result", "Kết quả AI"], ["usage", "Ghi mức sử dụng"], ["save", "Lưu kết quả chat"],
    ["background_summary", "Lên lịch tóm tắt"], ["publish", "Backend phát tin"],
    ["result", "Kết quả backend"], ["receipt", "Giao diện nhận tin"],
  ] },
] as const;

export const traceLabels: Record<string, string> = Object.fromEntries(
  traceGroups.flatMap<readonly [string, string]>(group => group.steps),
);

export const traceDescriptions: Partial<Record<string, string>> = {
  receive: "Ghi nhận câu hỏi của người dùng để bắt đầu theo dõi một lượt chat.",
  billing: "Kiểm tra Space còn được phép sử dụng AI theo hạn mức hiện tại hay không.",
  scope: "Xác định những tài liệu đã sẵn sàng và các trang được phép dùng cho câu hỏi này.",
  dispatch: "Gửi câu hỏi, lịch sử và phạm vi nguồn sang dịch vụ AI, rồi chờ phản hồi.",
  pipeline: "Điều phối toàn bộ lượt xử lý bên dịch vụ AI, từ định tuyến đến tạo kết quả.",
  runtime_config: "Nạp cấu hình AI hiện hành và khởi tạo kết nối tới nhà cung cấp model.",
  router: "Quyết định câu hỏi cần kiến thức chung hay căn cứ tài liệu, rồi chọn cách xử lý tiếp.",
  route_model: "Gọi model để phân loại ý định và đề xuất phạm vi hoặc kế hoạch tìm căn cứ.",
  route_fallback: "Gọi lại model để lấy ý định và phạm vi khi kết quả định tuyến ban đầu sai định dạng.",
  general: "Soạn câu trả lời trực tiếp từ kiến thức chung và ngữ cảnh hội thoại.",
  plan: "Thực thi kế hoạch tìm căn cứ theo từng việc tìm hoặc đọc.",
  plan_fallback: "Tạo một việc tìm hoặc đọc theo phạm vi khi Router chưa đưa ra kế hoạch dùng được.",
  legacy: "Dùng cách truy xuất theo phạm vi khi Router không có kế hoạch dùng được.",
  search: "Tìm các đoạn hoặc trang liên quan đến một truy vấn cụ thể trong các tài liệu được phép.",
  rewrite: "Làm rõ truy vấn bằng ngữ cảnh hội thoại khi câu hỏi nhắc đến ý đã nói trước đó.",
  hybrid: "Kết hợp tìm kiếm theo ngữ nghĩa và từ khóa để lấy các đoạn nguồn liên quan.",
  embedding: "Chuyển truy vấn thành vector để so khớp ngữ nghĩa với các đoạn đã lập chỉ mục.",
  dense: "Dùng Qdrant để tìm các đoạn có vector gần với vector của truy vấn.",
  bm25: "Tìm các đoạn trong chỉ mục theo mức độ khớp từ khóa với truy vấn.",
  rrf: "Gộp hai danh sách kết quả dựa trên thứ hạng từ Dense và BM25.",
  rerank: "Chấm lại độ liên quan của các đoạn ứng viên trước khi chọn đoạn để trả lời.",
  pick: "Giữ các đoạn xếp hạng cao nhất để đưa vào ngữ cảnh soạn câu trả lời.",
  keywords: "Xếp hạng trực tiếp các trang Markdown đã lưu khi tìm trên chỉ mục tắt hoặc trả về rỗng.",
  legacy_pages: "Dùng văn bản theo trang trong phạm vi yêu cầu làm nguồn dự phòng cho luồng truy xuất cũ.",
  plan_scope: "Đối chiếu phạm vi trong kế hoạch với danh sách tài liệu được phép đọc.",
  section: "Tìm đề mục trong Markdown và xác định phần văn bản thuộc đề mục đó.",
  page_scope: "Chọn đúng tệp và các trang cần đọc theo yêu cầu hoặc kế hoạch.",
  read: "Đọc văn bản theo thứ tự trong tài liệu, đề mục hoặc khoảng trang đã chọn.",
  direct: "Đưa nội dung theo trang thẳng vào ngữ cảnh khi phạm vi đủ ngắn.",
  groups: "Chia phạm vi dài thành các nhóm trang để lần lượt lấy căn cứ.",
  extract: "Dùng model để chọn các đoạn liên quan trong một nhóm trang.",
  source_check: "Đối chiếu từng đoạn được trích với văn bản trên trang gốc trước khi dùng.",
  evidence: "Tổng hợp căn cứ đã tìm và xác định phần còn thiếu trước khi chọn bước tiếp theo.",
  follow_up: "Dựa vào căn cứ hiện có để quyết định có cần thêm việc tìm nguồn hay cần hỏi lại.",
  round_start: "Đánh dấu vòng tìm thứ hai đã bắt đầu sau khi planner trả thêm việc cần làm.",
  budget: "Ghi lý do phải dừng hoặc thu hẹp truy xuất khi chạm giới hạn thời gian, số nhóm hoặc ngữ cảnh.",
  synthesis: "Soạn câu trả lời dựa trên căn cứ đã chọn và đề xuất trích dẫn cho các ý chính.",
  verify: "Kiểm tra đoạn trích có thật trong đúng tài liệu và trang được dẫn.",
  evaluate: "Đối chiếu câu trả lời với căn cứ để kiểm tra các nhận định có bám nguồn hay không.",
  retry: "Yêu cầu soạn lại khi trích dẫn hoặc kiểm định chưa đạt và vẫn còn lượt thử.",
  clarify: "Hỏi người dùng làm rõ đối tượng hoặc phạm vi cần đọc trước khi trả lời.",
  insufficient: "Trả thông báo khi thiếu căn cứ hữu ích hoặc câu trả lời vẫn chưa qua kiểm định.",
  ai_result: "Đóng gói câu trả lời, câu hỏi làm rõ hoặc thông báo thiếu căn cứ để gửi về Spring.",
  usage: "Ghi mức sử dụng AI do dịch vụ Python trả về cho lượt hỏi.",
  save: "Lưu câu hỏi và phản hồi vào lịch sử chat của Space.",
  background_summary: "Lên lịch cập nhật bản tóm tắt hội thoại khi lượt chat chạm mốc quy định.",
  publish: "Phát tin nhắn đã lưu qua WebSocket cho các thành viên đang mở Space.",
  result: "Ghi nhận lượt chat đã hoàn tất hoặc thất bại ở backend.",
  receipt: "Xác nhận trình duyệt của người hỏi đã nhận câu trả lời qua WebSocket hoặc khi tải lịch sử.",
} satisfies Record<(typeof traceGroups)[number]["steps"][number][0], string>;

export const stateLabels = {
  running: "Đang chạy", done: "Hoàn tất", skipped: "Bỏ qua", recovered: "Đã chuyển dự phòng",
  failed: "Lỗi", branch: "Chọn nhánh",
};

export const nodeWidth = 152;
export const nodeHeight = 52;
const coordinates = {
  receive: [3, 0], billing: [2, 1], scope: [3, 1], dispatch: [3, 2], pipeline: [3, 3],
  runtime_config: [4, 3], router: [3, 5],
  route_model: [4, 5], route_fallback: [5, 5], general: [2, 6], plan: [3, 6],
  plan_fallback: [4, 6], legacy: [2, 7], plan_scope: [3, 9], section: [3, 10], page_scope: [4, 10],
  search: [1, 9], read: [4, 11], rewrite: [1, 10], hybrid: [1, 11], embedding: [1, 12],
  dense: [1, 13], bm25: [2, 13], rrf: [1, 14], rerank: [1, 15], pick: [1, 16],
  keywords: [0, 10], legacy_pages: [0, 11], direct: [4, 12], groups: [5, 12], extract: [5, 13], source_check: [5, 14],
  budget: [6, 15], evidence: [3, 17], follow_up: [5, 17], round_start: [6, 17], synthesis: [3, 19], verify: [3, 20],
  evaluate: [3, 21], retry: [5, 21], clarify: [6, 19], insufficient: [4, 22],
  ai_result: [3, 24], usage: [3, 25], save: [3, 26], background_summary: [4, 26],
  publish: [3, 27], result: [3, 28], receipt: [3, 29],
} as const;

export type Point = { x: number; y: number };
export const initialPositions: Record<string, Point> = Object.fromEntries(
  Object.entries(coordinates).map(([id, [column, row]]) => [id, { x: 64 + column * 208, y: 48 + row * 81 }]),
);

const titleSpace = 34;
const sideSpace = 24;
const innerPadding = 6;

export function buildGroupFrames(positions: Record<string, Point>) {
  return traceGroups.flatMap(group => {
    const points = group.steps.flatMap(([id]) => positions[id] ? [positions[id]] : []);
    if (!points.length) return [];
    const left = Math.min(...points.map(point => point.x)) - sideSpace;
    const right = Math.max(...points.map(point => point.x)) + nodeWidth + sideSpace;
    const top = Math.min(...points.map(point => point.y)) - titleSpace;
    const bottom = Math.max(...points.map(point => point.y)) + nodeHeight + sideSpace;
    return [{ ...group, left, right, top, bottom }];
  });
}
export const groupFrames = buildGroupFrames(initialPositions);

export function constrainToGroup(stepId: string, point: Point, frames = groupFrames): Point {
  const frame = frames.find(group => group.steps.some(([id]) => id === stepId));
  if (!frame) return point;
  return {
    x: Math.max(frame.left + innerPadding, Math.min(point.x, frame.right - nodeWidth - innerPadding)),
    y: Math.max(frame.top + titleSpace - innerPadding, Math.min(point.y, frame.bottom - nodeHeight - innerPadding)),
  };
}

export const traceEdges = [
  ["receive", "billing"], ["billing", "scope"], ["scope", "dispatch"], ["dispatch", "pipeline"],
  ["pipeline", "runtime_config"], ["runtime_config", "router"],
  ["router", "route_model"], ["route_model", "route_fallback"], ["router", "general"], ["router", "plan"],
  ["router", "plan_fallback"], ["plan_fallback", "plan"], ["plan", "plan_scope"], ["plan_scope", "section"], ["plan_scope", "page_scope"],
  ["plan_scope", "search"], ["section", "search"], ["section", "read"], ["page_scope", "read"],
  ["read", "direct"], ["read", "groups"],
  ["groups", "extract"], ["extract", "source_check"], ["read", "evidence"], ["search", "hybrid"],
  ["search", "keywords"], ["hybrid", "embedding"], ["embedding", "dense"],
  ["embedding", "bm25"], ["dense", "rrf"], ["bm25", "rrf"], ["rrf", "rerank"], ["rrf", "pick"], ["rerank", "pick"],
  ["pick", "evidence"], ["keywords", "evidence"], ["evidence", "follow_up"], ["follow_up", "round_start"],
  ["round_start", "section"], ["round_start", "page_scope"], ["round_start", "search"], ["round_start", "clarify"],
  ["read", "budget"], ["search", "budget"], ["plan_scope", "budget"], ["round_start", "budget"],
  ["evidence", "synthesis"], ["plan", "clarify"], ["plan_scope", "clarify"], ["section", "clarify"],
  ["page_scope", "clarify"], ["follow_up", "clarify"], ["evidence", "clarify"], ["plan_scope", "insufficient"],
  ["evidence", "insufficient"], ["synthesis", "verify"], ["synthesis", "insufficient"],
  ["verify", "evaluate"], ["verify", "retry"], ["verify", "insufficient"], ["evaluate", "retry"], ["retry", "synthesis"],
  ["evaluate", "insufficient"], ["evaluate", "ai_result"], ["clarify", "ai_result"], ["insufficient", "ai_result"],
  ["general", "ai_result"], ["ai_result", "usage"], ["usage", "save"], ["usage", "result"],
  ["save", "publish"], ["save", "result"], ["save", "background_summary"], ["publish", "result"],
  ["scope", "result"], ["billing", "result"], ["dispatch", "result"], ["pipeline", "result"], ["result", "receipt"],
] as const;

export function edgePoints(from: string, to: string, positions: Record<string, Point>): Point[] {
  const a = positions[from], b = positions[to];
  const middle = (p: Point) => p.x + nodeWidth / 2;
  const down = b.y >= a.y + nodeHeight + 16;
  const start = { x: middle(a), y: a.y + nodeHeight };
  const end = { x: middle(b), y: b.y };
  const obstacles = Object.entries(positions).filter(([id]) => id !== from && id !== to).map(([, p]) => p);
  const clear = (points: Point[]) => points.slice(1).every((p, i) => {
    const q = points[i];
    return obstacles.every(o => Math.max(p.x, q.x) <= o.x - 6 || Math.min(p.x, q.x) >= o.x + nodeWidth + 6
      || Math.max(p.y, q.y) <= o.y - 6 || Math.min(p.y, q.y) >= o.y + nodeHeight + 6);
  });
  const candidates: Point[][] = [];
  if (down) {
    const rows = [start.y + 14, end.y - 14, (start.y + end.y) / 2,
      ...obstacles.flatMap(p => [p.y - 12, p.y + nodeHeight + 12])];
    for (const y of rows.filter(y => y > start.y && y < end.y)) {
      candidates.push([start, { x: start.x, y }, { x: end.x, y }, end]);
    }
  }
  if (Math.abs(a.y - b.y) < 16 && Math.abs(a.x - b.x) > nodeWidth) {
    const right = b.x > a.x;
    const p = { x: a.x + (right ? nodeWidth : 0), y: a.y + nodeHeight / 2 };
    const q = { x: b.x + (right ? 0 : nodeWidth), y: b.y + nodeHeight / 2 };
    const x = (p.x + q.x) / 2;
    candidates.push([p, { x, y: p.y }, { x, y: q.y }, q]);
  }
  const columns = Object.values(positions).flatMap(p => [p.x - 16, p.x + nodeWidth + 16]);
  for (const x of columns) {
    candidates.push([start, { x: start.x, y: start.y + 13 }, { x, y: start.y + 13 },
      { x, y: end.y - 13 }, { x: end.x, y: end.y - 13 }, end]);
  }
  const length = (points: Point[]) => points.slice(1).reduce((n, p, i) =>
    n + Math.abs(p.x - points[i].x) + Math.abs(p.y - points[i].y), 0);
  candidates.sort((p, q) => length(p) - length(q));
  if (from === "follow_up" || from === "retry") {
    const x = Math.max(...columns) + (from === "follow_up" ? 24 : 42);
    const outside = [start, { x: start.x, y: start.y + 13 }, { x, y: start.y + 13 },
      { x, y: end.y - 13 }, { x: end.x, y: end.y - 13 }, end];
    if (clear(outside)) return outside;
  }
  return candidates.find(clear) ?? candidates[0];
}
