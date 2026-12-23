---
name: ship-task
description: Chạy trọn một đợt việc của us-homes (gộp các task liên quan vào một PR) từ issue đến merge vào develop. Chỉ dùng khi người dùng ra lệnh làm task, ví dụ "/ship-task", "/ship-task #8", "/ship-task gom cụm marker", "làm task tiếp theo".
---

# Làm trọn một đợt việc bằng một lệnh

Lệnh của người dùng là sự đồng ý cho toàn bộ flow dưới đây: tạo issue, tạo nhánh, code, commit, push, mở PR và merge vào `develop`, nếu đủ điều kiện ở bước 8. Không hỏi lại giữa chừng.

Đơn vị làm việc là **đợt**: nhiều task liên quan, chung một issue, một nhánh, một PR, một lần chờ CI. Làm **tuần tự từng đợt**: merge xong đợt này mới bắt đầu đợt sau, tới khi các việc còn lại đều phải chờ người dùng. Chi tiết về đặt tên và mẫu issue, PR nằm trong skill `git-workflow`.

## Tự quyết, không hỏi

Gặp lựa chọn thì chọn phương án hợp với `docs/` và code hiện có nhất, làm tiếp, rồi ghi vào mục "Quyết định" của PR: đã chọn gì, vì sao, cách đổi lại. Áp dụng cho cả:

- Phạm vi, cách gộp đợt, tên, giao diện, chi tiết kỹ thuật.
- Thư viện "Chờ chốt" hoặc chưa có trong `docs/09-tech-stack.md`: chọn theo tiêu chí ở mục "Quy tắc" của tài liệu đó, cập nhật bảng trong cùng PR. Đổi kiến trúc thì thêm ADR.
- Tài liệu mâu thuẫn: theo `CLAUDE.md` rồi tới code đang chạy, sửa tài liệu sai trong cùng PR.

## Không bao giờ làm

- Merge vào `main`, kể cả PR phát hành, nếu người dùng chưa xác nhận rõ PR đó.
- Dùng `gh pr merge --admin`, `--no-verify`, hoặc sửa branch protection để qua được kiểm tra.
- Xoá, bỏ qua hoặc nới lỏng test và lint để CI xanh.
- Force push lên `main`, `develop`. Commit `.env`, secret hoặc `apps/api/src/generated`.
- Tắt tiến trình không do mình khởi động.

## Các bước

Nếu `gh` chưa có trong PATH, dùng `"/c/Program Files/GitHub CLI/gh.exe"`.

### 1. Chọn đợt

| Lệnh               | Task gốc của đợt                                                       |
| ------------------ | ---------------------------------------------------------------------- |
| Không có tham số   | Mục đầu tiên chưa xong trong `docs/07-progress.md`, đọc từ trên xuống  |
| Số issue, như `#8` | Issue đó                                                               |
| Mô tả tự do        | Việc khớp trong `docs/07-progress.md`, nếu không có thì làm theo mô tả |

Từ task gốc, **gộp thêm** các task chưa xong:

- Cùng phần trong `docs/07-progress.md`, cùng tính năng, hoặc cùng đụng một nhóm file.
- Task nhỏ (sửa cấu hình, tài liệu, một component) luôn ghép vào đợt gần nhất, không mở PR riêng.
- Đợt thường có 3 đến 6 task và dưới khoảng 1.500 dòng, không tính lockfile, code sinh tự động và migration. Đây là mức định hướng: hơn một chút vẫn giữ chung.

Chỉ tách PR khi:

- Migration đổi tên hoặc xoá cột cần hai lần deploy.
- Một task bị chặn (xem "Việc phải chờ người dùng"): bỏ task đó ra, làm phần còn lại.
- Đợt vượt xa mức trên và tách được thành hai phần độc lập.

Kiểm tra: `gh auth status`, `git status --short`. Có thay đổi chưa commit không thuộc task thì dừng lại. Việc mà đợt phụ thuộc phải đã xong hoặc nằm trong chính đợt đó.

### 2. Issue

Mỗi đợt một issue, các task là checklist trong "Tiêu chí hoàn thành". Tìm issue đang mở bằng `gh issue list --state open`. Có rồi thì dùng lại, và PR ghi `Closes #<số>` cho từng issue mà đợt giải quyết. Chưa có thì tạo theo mẫu trong `git-workflow`, trích các dòng việc trong `docs/07-progress.md`.

Label: dùng `type:*` nếu repo đã có. Nếu chưa, `feat` gắn `enhancement`, `fix` gắn `bug`, `docs` gắn `documentation`, loại khác không gắn.

### 3. Nhánh

```bash
git switch develop
git pull --ff-only origin develop
git log --oneline origin/develop..origin/main   # phải trống
git switch -c <type>/<số-issue>-<mô-tả-ngắn>
```

Nếu `main` có commit mà `develop` chưa có: mở PR từ `main` vào `develop`, chờ CI xanh, merge bằng `gh pr merge <số-pr> --merge` (không squash, không xoá nhánh), rồi mới tạo nhánh.

### 4. Code

Đọc tài liệu theo bảng "Khi làm việc gì" trong `CLAUDE.md` và dùng đúng skill của loại việc. Làm lần lượt từng task trong đợt, xong task nào chạy test liên quan của task đó. Việc phát sinh nhỏ hoặc cần cho đợt thì làm luôn; việc lớn không liên quan thì thêm một dòng vào `docs/07-progress.md` cho đợt sau.

### 5. Kiểm tra

Chạy trọn bộ một lần khi cả đợt đã xong:

```bash
npm run format
npm run lint
npm run typecheck
npm test
npm run build
```

- Viết test cho logic mới. `npm test` cần Postgres đang chạy (`npm run db:up`).
- Chạy thử thật: API thì gọi endpoint, web thì mở trình duyệt ở light, dark và 360 px.
- Web có thể chạy ở `:3001` nếu `:3000` đang bận. Tắt server của mình khi xong.
- Lỗi thì đọc và sửa. Sửa 2 lần không được thì gỡ task gây lỗi khỏi đợt, ghi lý do vào `docs/07-progress.md`, làm tiếp phần còn lại.

Sau đó chạy skill `code-review` và sửa hết mục "Chưa đạt".

### 6. Commit, push, PR

Mỗi đợt **một PR chứa cả code lẫn docs**, nên chỉ chờ CI một lần. Đợt có nhiều task thì tách mỗi task một commit và merge bằng `--merge` để giữ từng commit; đợt một task thì dùng `--squash`. Không mở PR docs riêng.

1. Cập nhật docs trong cùng commit với code:
   - `docs/07-progress.md`: dòng của mọi task trong đợt thành `[x]`.
   - Docs khác mà đợt đụng tới (API, database, token, thư viện, skill).
2. Commit, rebase lên `origin/develop`, `git push -u origin HEAD`. Push nhánh task không chạy CI.
3. Mở PR vào `develop` theo mẫu trong `git-workflow`, có `Closes #<số>`, danh sách task và mục "Quyết định". CI bắt đầu chạy.
4. **Ngay lập tức** ghi `(#<số-PR>)` vào các dòng task của đợt, `git commit --amend --no-edit`, `git push --force-with-lease`. CI có `cancel-in-progress` nên lượt đầu bị huỷ sau vài giây, chỉ lượt sau tính.

#### Docs và xung đột

- Làm tuần tự nên không có PR nào khác chạm `docs/07-progress.md`; PR của đợt được sửa cả file này.
- Người dùng giao thêm việc giữa chừng: ghép vào đợt đang làm nếu PR chưa mở, nếu không thì vào đợt kế tiếp. Không mở PR docs riêng.
- Nếu rebase xung đột chỉ ở file docs: giữ cả hai phía, `git rebase --continue`, `git push --force-with-lease`, rồi merge ngay khi CI xanh, không cần hỏi.

### 7. Chờ CI rồi mới làm tiếp

Theo dõi CI ở nền và **không làm đợt khác** trong lúc chờ:

```bash
gh pr checks <số-pr> --watch --interval 30   # chạy nền, có thông báo khi xong
```

- Chờ thông báo, không poll, không đọc file hay viết code cho đợt khác để tiết kiệm token.
- Xanh: merge theo bước 8 rồi quay lại bước 1 cho đợt mới (nhánh mới luôn tạo từ `develop` vừa pull). Docs đã nằm trong PR nên không có bước đồng bộ riêng.
- Đỏ: đọc log bằng `gh run view <id> --log-failed`, sửa, push, chờ lần CI tiếp theo. Đỏ sau 2 lần sửa vì cùng một nguyên nhân thì gỡ task gây lỗi khỏi PR; không gỡ được thì dừng lại và báo.
- Chỉ có tối đa **một** PR mở tại một thời điểm. Không dùng `git worktree` cho repo này.

Nếu báo chưa có check, chạy lại sau khi GitHub nhận commit.

### 8. Tự merge

Chỉ merge khi **tất cả** điều kiện đều đúng:

- [ ] PR nhắm vào `develop`
- [ ] `Verify` và `E2E` xanh trên commit mới nhất
- [ ] `mergeStateStatus` là `CLEAN`
- [ ] Nhánh có đủ commit của `develop` (`gh api repos/{owner}/{repo}/compare/develop...<sha> -q .behind_by` trả `0`), vì CI không chạy lại sau khi merge
- [ ] Lệnh ở bước 5 đều qua và `code-review` không còn "Chưa đạt"
- [ ] Không chứa việc thuộc mục "Việc phải chờ người dùng"

```bash
gh pr merge <số-pr> --merge --delete-branch --match-head-commit "$(git rev-parse HEAD)"
git switch develop
git pull --ff-only origin develop
git fetch --prune origin
git branch -D <nhánh>
```

Chỉ xoá nhánh local sau khi `gh pr view <số-pr> --json state` trả `MERGED`.

### 9. Báo cáo

Nói ngắn gọn: đã làm gì, link issue và PR, quyết định đã tự chọn, đã kiểm tra gì, điều gì chưa kiểm tra được, việc nào đang chờ người dùng. Không hỏi có làm tiếp hay không.

## Việc phải chờ người dùng

Chỉ gồm những việc dưới đây. Gặp thì **bỏ qua, làm các task khác**, rồi hỏi gộp một lần ở báo cáo cuối:

- Cần tài khoản, secret, trả phí hoặc thao tác ngoài repo: Neon, Render, Vercel, Google OAuth, Sentry, tên miền, cài đặt GitHub.
- Có thể mất dữ liệu: xoá cột hoặc bảng, đổi `onDelete`, `migrate reset`, xoá dữ liệu trong database.
- Merge vào `main`, tức phát hành lên production.
- Văn bản pháp lý cần luật sư duyệt.

Có thay đổi chưa commit không rõ của ai thì giữ nguyên, không stash hay xoá, và báo ngay vì không tạo nhánh sạch được.
