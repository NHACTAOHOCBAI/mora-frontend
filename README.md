# Mora Frontend

Ứng dụng web của Mora — không gian học tập cộng tác, nơi nhóm có thể tập hợp tài liệu, hỏi đáp với AI có dẫn nguồn và tạo bộ ôn tập từ chính tài liệu của mình.

## Vai trò trong hệ thống

```mermaid
flowchart LR
  U[Người dùng] --> FE[React + Vite\nFrontend :5173]
  FE -->|REST + JWT| BE[Spring Boot API\nBackend :8080]
  FE -->|STOMP/WebSocket| BE
  BE --> PG[(PostgreSQL\n:5433)]
  BE --> AI[FastAPI AI Service\n:8000]
  BE --> R2[Cloudflare R2]
  AI --> Q[(Qdrant\n:6333 / :6334)]
  AI --> G[OpenAI]
```

Frontend giao tiếp với Backend qua REST API tại `/api`; token JWT được tự động gắn vào mỗi request. Với chat trong không gian, frontend dùng STOMP qua WebSocket để nhận tin nhắn và trạng thái đang nhập theo thời gian thực.

## Công nghệ

- React 19, TypeScript, Vite 8 và Tailwind CSS 4.
- React Router 7 cho định tuyến và route guard.
- Axios cho REST API; TanStack React Query cho dữ liệu bất đồng bộ.
- STOMP.js cho WebSocket; React Hook Form + Zod cho biểu mẫu.
- shadcn/ui, Base UI, Lucide và Recharts cho giao diện.

## Cấu trúc chính

```text
src/
├── components/  # Thành phần UI dùng lại
├── features/    # Logic theo nghiệp vụ: auth, chat, space, ...
├── layouts/     # MainLayout và AdminLayout
├── pages/       # Màn hình auth, người dùng và quản trị
├── providers/   # React Query và theme
├── routes/      # Router, ProtectedRoute, GuestRoute
├── services/    # API client và tích hợp HTTP
└── types/       # Kiểu dữ liệu dùng chung
```

## Khả năng hiện có

- Landing page công khai tại `/`, cùng Điều khoản, Chính sách quyền riêng tư và Trợ giúp.
- Đăng ký, đăng nhập bằng email hoặc Google, chấp nhận văn bản pháp lý, hồ sơ, đổi mật khẩu và khôi phục mật khẩu.
- Thư viện tại `/library`, thông báo tại `/notifications`, gói sử dụng tại `/plans` và xác minh email tại `/verify-email`.
- Ghi chú tại `/space/:spaceId/notes/:noteId?`. Backend trả `canWrite` cho Owner và Editor để giao diện bật chỉnh sửa; người xem có thể đọc ghi chú.
- Dashboard tại `/app`: tạo, tham gia và quản lý Space học tập.
- Tải PDF, theo dõi trạng thái xử lý, chọn tài liệu làm phạm vi hỏi đáp.
- Chat nhóm realtime; hỏi AI dựa trên tài liệu với citation theo tài liệu/trang; ghim tin nhắn.
- Tạo bộ ôn tập, flashcard và quiz từ tài liệu trong Space.
- Trung tâm quản trị tại `/admin` cho Admin: tổng quan, thành viên, Space, tài liệu và cấu hình AI (`/admin/settings`).

Các trang nặng được lazy-load. Route `/app`, `/space/:spaceId` và các thao tác tài khoản yêu cầu đăng nhập; `/admin` yêu cầu `ROLE_ADMIN`.

## Chat trong không gian học tập

Mỗi không gian có hai loại tin nhắn, dùng chung lịch sử nhưng có luồng xử lý khác nhau:

| Loại | Cách gửi | Xử lý |
| --- | --- | --- |
| Chat nhóm | `POST /api/chat/space/message` | Backend lưu và phát ngay cho thành viên; không gọi AI. |
| Câu hỏi AI | `POST /api/chat/space` | Backend gọi AI Service theo kiến trúc RAG, rồi phát câu hỏi và phản hồi AI. |

Bộ ôn tập dùng các endpoint `/api/spaces/{spaceId}/study-sets` và `/api/study-sets/{id}/quiz/grade`; Backend yêu cầu AI Service tạo flashcard/quiz từ tài liệu mà thành viên đã chọn.

`useSpaceChatHistory` tải lịch sử bằng React Query. Sau khi gửi thành công, các mutation làm mới cache `chat-history`; đồng thời `useSpaceSocket` nhận bản cập nhật realtime để các thành viên trong cùng space nhìn thấy message ngay.

```mermaid
sequenceDiagram
  participant UI as ChatContainer
  participant API as REST API
  participant WS as STOMP /ws
  participant BE as Mora Backend

  UI->>API: Gửi chat nhóm hoặc câu hỏi AI
  API->>BE: Request kèm JWT
  BE-->>WS: Publish /topic/spaces/{id}/messages
  WS-->>UI: Message mới cho mọi thành viên
  UI->>WS: Publish /app/spaces/{id}/typing
  WS-->>UI: Broadcast /topic/spaces/{id}/typing
```

Kết nối STOMP dùng endpoint `/ws`, gửi JWT qua header `Authorization`, tự reconnect sau 3 giây và dùng heartbeat hai chiều mỗi 4 giây. Space theo dõi tin nhắn, trạng thái đang nhập, ghim, ghi chú và tiến độ AI dưới `/topic/spaces/{spaceId}/`. Chuông thông báo dùng `/user/queue/notifications`. Citation trong phản hồi AI cho phép mở đúng tài liệu và trang PDF.

Luồng agent, retrieval, fallback và cách tạo citation được mô tả chi tiết tại [kiến trúc chatbot của AI Service](../mora-ai/README.md#kiến-trúc-chatbot).

## Yêu cầu

- Node.js phiên bản LTS mới.
- Backend Mora đang chạy, mặc định tại `http://localhost:8080`.

## Cấu hình môi trường

Tạo file `.env` trong thư mục này khi Backend không ở địa chỉ mặc định:

```env
VITE_API_BASE_URL=http://localhost:8080/api
VITE_GOOGLE_CLIENT_ID=
```

Nếu không đặt biến trên, ứng dụng cũng dùng giá trị mặc định `http://localhost:8080/api`. URL WebSocket được suy ra từ cùng host, vì vậy không thêm hậu tố `/api` vào host WebSocket.

Để bật nút Google Sign-In, đặt `VITE_GOOGLE_CLIENT_ID` bằng `GOOGLE_CLIENT_ID` của backend. Cả hai hook WebSocket bỏ hậu tố `/api`, đổi `http(s)` thành `ws(s)` và nối `/ws`. Khi dùng đường dẫn tương đối `/api`, reverse proxy cần chuyển tiếp cả `/ws`. Khởi động lại Vite sau khi đổi biến môi trường.

## Chạy local

```bash
npm install
npm run dev
```

Vite sẽ in URL local (thông thường là `http://localhost:5173`). Landing page ở `/`; dashboard sau khi đăng nhập ở `/app`.

Các lệnh hữu ích:

```bash
npm run lint     # kiểm tra ESLint
npm run build    # kiểm tra TypeScript và tạo bản production
npm run preview  # xem thử bản build
```

## Chạy bằng Docker

```powershell
docker build --build-arg VITE_API_BASE_URL=http://localhost:8080/api -t mora-frontend .
docker run --rm -p 5173:8080 mora-frontend
```

Dockerfile phục vụ bản build bằng Nginx. Khi dùng Google Sign-In, truyền thêm build argument `VITE_GOOGLE_CLIENT_ID`.

## Liên quan đến các service khác

- Cài và chạy Backend tại [`../mora-backend/README.md`](../mora-backend/README.md).
- Cài và chạy AI Service tại [`../mora-ai/README.md`](../mora-ai/README.md).
- Chạy toàn bộ stack qua Docker Compose tại [`../deploy/README.md`](../deploy/README.md).
- Không đặt API key, mật khẩu cơ sở dữ liệu hay secret trong frontend.

## Hạn mức PDF trong Space

Mỗi PDF tối đa 15 MB (15.728.640 byte). Hạn mức dùng chung theo gói của chủ Space, gồm Free 10, Pro 15 và Team 20 PDF. Space do quản trị viên sở hữu được miễn giới hạn số tệp. Không đặt hạn mức số trang.

Mọi trạng thái đều chiếm chỗ, kể cả tệp lỗi. Thử lại không chiếm thêm chỗ. Khi hạ gói, hệ thống giữ tài liệu cũ và chỉ cho tải thêm khi số tệp thấp hơn hạn mức.

Triển khai backend trước frontend. Sidebar lấy hạn mức từ Space, cảnh báo từ 80% và khóa tải mới khi đầy. Danh sách tự cập nhật sau thao tác, mỗi 3 giây trong lúc xử lý và mỗi 30 giây khi đang mở Space ở trạng thái chờ.

## Phê duyệt nâng gói

Mỗi tài khoản có tối đa một yêu cầu đang chờ. Quyền lợi hiện tại được giữ nguyên đến khi Admin duyệt. Chu kỳ mới bắt đầu lúc duyệt. Chưa tích hợp thanh toán.

- Người dùng mở /plans để gửi, hủy hoặc xem 10 yêu cầu gần nhất. Phải hủy lịch hạ gói trước khi yêu cầu nâng. Hạ gói vẫn theo kỳ hiện tại.
- Admin mở /admin/plan-requests để lọc, xem lịch sử và xử lý yêu cầu. Khi từ chối, nhập lý do cho người dùng. Admin có thể cập nhật gói trực tiếp từ Quản lý thành viên, thao tác thay đổi này hủy yêu cầu đang chờ.
- Trang quản trị làm mới danh sách và số lượng mỗi 15 giây. Thông báo qua WebSocket dẫn đến chi tiết yêu cầu hoặc /plans.
