# LovelyAlert 1.0 — kế hoạch viết lại toàn bộ

## Trạng thái (cập nhật 2026-12-02)

Phase 0–7 xong trên nhánh `rewrite/v1`; phase 8 (docs) và 9 (phát hành) đang làm. Version mọi package: `1.0.0-beta.0` (publish lên dist-tag `next`).

Lệch so với kế hoạch bên dưới (đã quyết khi làm):
- **Kích thước**: mục tiêu `confirm` ≤ 5 kB / tất cả ≤ 12 kB **không đạt**. Đo thật (tree-shake + minify, gồm CSS): confirm ≈ 9 kB, toast ≈ 8 kB, forms ≈ 12,7 kB, cả entry ≈ 18 kB. Ngân sách khoá trong `packages/core/scripts/size.ts`.
- Build bằng **Vite 8** library mode (tsdown vẫn 0.x). TypeScript 7 cho core/react/catalog/mcp; **TypeScript 6** cho vue/svelte/docs vì vue-tsc, svelte-check, astro check cần TS JS API mà TS 7 không còn.
- MCP dùng **SDK v2** (`@modelcontextprotocol/server` + `node`), `ext-apps` 2 cho `preview_alert`.
- Input giàu nằm chung một entry `lovely-alert/inputs` (không tách 3 subpath). Bỏ option `nonce` vì CSS nạp bằng `adoptedStyleSheets`.
- Test trình duyệt: `maxWorkers: 4` mỗi engine; nhiều trang hơn làm đói CPU và gây test chập chờn.

## Context

LovelyAlert 0.1.1 (5 package trên npm) chạy được nhưng nền móng đã cũ so với nền tảng web 2026:

- **Core tự viết lại mọi thứ trình duyệt đã có sẵn**: `div[role=dialog]` thay vì `<dialog>`, focus trap / Esc / scroll lock / z-index 100000 bằng JS, animation bằng keyframe + `setTimeout` 400 ms.
- **Bug thật đang tồn tại**: toast không bao giờ chạy animation thoát (đụng specificity), một phím Esc đóng mọi toast lẫn modal, `update()` vô tác dụng với toast, `topLayer` nhiều khả năng vỡ layout, 8 option khai báo trong type nhưng không cài.
- **Không tree-shake được** (~14.7 kB gzip luôn kéo theo confetti, âm thanh, mọi loại input, i18n), CSS nhúng chuỗi nên bị CSP chặn, `html`/`footer`/`iconHtml` đi thẳng vào `innerHTML`, không hỗ trợ Trusted Types.
- **Toast thiếu hẳn bộ tính năng chuẩn hiện nay**: swipe, promise, update theo id, queue, giới hạn hiển thị, stack chồng.
- **Wrapper React/Vue chỉ ~20 dòng**, không có component khai báo; MCP dùng bản sao dữ liệu chép tay (đã lệch so với core), `VERSION='0.0.0'`; snippet catalog là chuỗi không typecheck (có snippet dùng option không tồn tại); docs là Astro 4 với textarea.

**Quyết định của user (2026-12-02):** phá API hoàn toàn và ra **1.0.0** (giữ tên package); hướng thị giác **Morph + spring**; **chỉ trình duyệt hiện đại**; viết lại **cả 4 phần** (core, wrapper, MCP, docs). Yêu cầu cũ vẫn giữ: là sản phẩm độc lập, **không được trông giống SweetAlert2**.

**Kết quả mong muốn:** một thư viện overlay "platform-native" — nhỏ, truy cập tốt, chuyển động có vật lý, dialog nở ra từ chính nút bấm, toast dạng viên thuốc co giãn — kèm wrapper khai báo, MCP sinh code đúng theo type thật, và docs có playground.

---

## 1. Ngôn ngữ thiết kế "Morph + spring"

| Thành phần | Quy định |
|---|---|
| Bề mặt | Đặc, không phụ thuộc blur (blur từng gây lag khi mở modal). Màu bằng `oklch` + `light-dark()`, viền hairline bằng `color-mix`. Bo góc lớn (20 px dialog, pill cho toast), `corner-shape: squircle` là nâng cấp tuỳ chọn. |
| Dialog | Bố cục lệch trái hiện có (badge icon đặc + tiêu đề + nút góc phải) được giữ làm khung, **điểm nhận diện mới là chuyển động**: nở ra từ vị trí nút đã bấm, thu về đúng nút đó khi đóng. Backdrop chỉ tối mờ, không blur. |
| Toast | **Pill đảo màu** (nền tối trên giao diện sáng và ngược lại) chỉ gồm icon + tiêu đề; có mô tả/nút hành động thì **giãn thành thẻ** khi hover/focus hoặc ngay khi xuất hiện. Chồng kiểu stack thu gọn, hover thì xoè ra. Trạng thái promise: spinner → dấu tích morph tại chỗ. |
| Sheet | Dưới 480 px (container query), dialog tự trình bày thành bottom-sheet kéo được; desktop vẫn là dialog. |
| Chuyển động | Lò xo bằng CSS `linear()` (sinh lúc build từ stiffness/damping, 0 byte JS runtime): `--la-spring-snappy`, `--la-spring-soft`, `--la-spring-bouncy`. Cử chỉ (vuốt toast, kéo sheet) dùng pointer events + WAAPI, chuyển tiếp vận tốc khi thả. `prefers-reduced-motion`: chỉ còn fade ngắn, spinner vẫn quay. |
| Skin | Mặc định `solid`. Skin phụ qua `data-la-skin`: `glass` (liquid glass, chỉ cho toast/pill), `minimal`. Skin chỉ đổi token, không đổi DOM. |

---

## 2. Kiến trúc core mới (`packages/core`, package `lovely-alert`)

**Nguyên tắc: để trình duyệt làm, JS chỉ điều phối.**

| Việc | Hiện tại | Mới |
|---|---|---|
| Modal | `div` + focus trap JS | `<dialog>.showModal()`: top layer, `inert` phần còn lại, trả focus — đều là native |
| Đóng bằng Esc / click ngoài | listener trên `document` | sự kiện `cancel` + thuộc tính `closedby`; Safari chưa có `closedby` nên có fallback nhỏ (so toạ độ click với rect dialog) |
| Xếp chồng | 1 modal, cái mới "superseded" cái cũ | xếp chồng native của top layer; option `stacking: 'stack' \| 'replace' \| 'queue'` |
| Animation vào/ra | keyframe + class + timeout 400 ms | `@starting-style` + `transition-behavior: allow-discrete`; chờ thoát bằng `Promise.allSettled(el.getAnimations({subtree:true}).map(a => a.finished))`, không còn timeout đoán mò |
| Toast viewport | `div` fixed, z-index | `popover="manual"` trong top layer, `role="region"` + phím tắt nhảy vào vùng toast; live region đúng chuẩn (bỏ `aria-modal`, bỏ đọc 2 lần) |
| CSS | chuỗi inline trong `<style>` | file thật `lovely-alert/styles.css` trong `@layer lovely-alert.{tokens,base,parts,skins}`; entry mặc định tự nạp bằng constructable stylesheet (`adoptedStyleSheets`), có option `nonce` và có thể tắt auto-inject |
| Nội dung HTML | `innerHTML` thô | chuỗi **luôn là text**. Nội dung giàu: truyền `Node` / hàm render `(el) => void` / `html: trusted(value)` (chấp nhận `TrustedHTML`; dùng `setHTML` của Sanitizer API khi có). `attributes` qua allowlist; tên/giá trị token theme được validate trước khi ghép CSS |
| State | 8 biến module toàn cục | `createLovely({ target, nonce, locale, defaults })` trả về một scope; singleton mặc định tạo lười. Toast store là reducer thuần |

**API công khai (named export, tree-shake được):**

```ts
import { alert, confirm, prompt, form, dialog, toast, sheet } from 'lovely-alert'

await confirm({ title: 'Xoá dự án?', description: '…', tone: 'danger', confirm: 'Xoá', from: event })
const name = await prompt({ title: 'Tên mới', input: { type: 'text', required: true, validate } })
const data = await form({ title: '…', fields: {...}, schema })     // Standard Schema (zod/valibot/arktype)

const d = dialog({...}); d.update({...}); d.close(value); await d.result   // { status: 'confirmed'|'denied'|'dismissed', value, reason }

const t = toast.success('Đã lưu', { description, action: { label: 'Hoàn tác', onClick } })
t.update({...}); t.dismiss()
toast.promise(p, { loading, success, error })
```

- `from` (event hoặc element) là gốc morph; bỏ trống thì lấy phần tử vừa nhận pointerdown/focus.
- Prompt/form dùng `<form method="dialog">` thật + Constraint Validation API, cộng `validate` async.
- Tách subpath để chỉ trả tiền cho thứ mình dùng: `lovely-alert/inputs/{otp,rating,tags}`, `lovely-alert/effects` (confetti, âm thanh), `lovely-alert/locales/{vi,…}`, `lovely-alert/elements` (custom element `<lovely-toaster>`, `<lovely-dialog>` dùng được với `commandfor`), `lovely-alert/styles.css`.
- Bỏ: builder `la.build()`, `mixin`, UMD/CJS. Giữ một bản IIFE (`LovelyAlert` global) cho CDN. `chain()` thành `steps()`.

**Bố cục module** (mỗi file một trách nhiệm, thay cho `LovelyAlert.ts` 563 dòng):
`scope.ts` · `dialog/{controller,render,dismiss}.ts` · `toast/{store,viewport,gesture,promise}.ts` · `sheet/drag.ts` · `motion/{spring,morph,settle}.ts` · `form/{fields,validate}.ts` · `theme/{tokens,define}.ts` · `content.ts` (text/Node/trusted) · `i18n.ts` · `styles/*.css`.

**Hàm thuần có test riêng (Node, không cần DOM):** bộ giải lò xo → `linear()`, reducer của toast store (queue, max visible, update, dismiss), chuẩn hoá option, sinh CSS theme + validate token, quyết định dismiss (`closedby` fallback), tính quán tính khi thả cử chỉ.

**Tái dùng từ code cũ** (đã chạy đúng, chuyển sang chứ không viết lại): SVG icon vẽ nét trong `packages/core/src/core/icons.ts`; đọc giá trị otp/rating/tags trong `core/inputs.ts`; `core/timer.ts` (pause/resume/increase); confetti trong `core/effects.ts`; chuỗi en/vi trong `core/i18n.ts`; `scripts/check-dist.mjs` và `scripts/sync-version.mjs` (mở rộng sang MCP).

### Ba rủi ro kỹ thuật phải thử trước (spike, phase 1)

1. **Toast bị `inert` khi có modal dialog mở.** `showModal()` làm mọi thứ ngoài dialog trơ, kể cả popover toast. Hướng xử lý cần kiểm chứng: chuyển viewport toast vào dialog trên cùng khi nó mở, trả lại khi đóng.
2. **Morph từ nút bấm.** So hai cách: (a) FLIP bằng WAAPI từ rect của trigger — ngắt giữa chừng được, chạy mọi nơi; (b) View Transitions cùng tài liệu — morph thật nhưng đóng băng tương tác trong lúc chạy. Dự kiến (a) là mặc định, (b) là `morph: 'view-transition'` tuỳ chọn; chốt sau khi đo trên Chromium/Firefox/WebKit.
3. **Animation thoát trên Firefox/Safari** khi thiếu transition cho `overlay`: xác nhận `getAnimations().finished` đủ để giữ dialog trong top layer tới khi xong.

Tiêu chí qua spike: chạy đúng trên cả 3 engine trong Playwright, không dùng timeout cố định.

---

## 3. Wrapper

Cả ba đều có **API khai báo lẫn mệnh lệnh**, render nội dung framework vào slot của core (portal/teleport), đăng ký vào toast store bằng cơ chế phản ứng gốc của framework, an toàn SSR.

- `@lovely-alert/react` (React 19): `<Toaster/>`, `<Dialog open onOpenChange>…</Dialog>`, `useConfirm()`, `toast()` nhận `ReactNode`. Sửa lỗi cũ: unmount không còn đóng alert của component khác.
- `@lovely-alert/vue` (Vue 3.5): plugin + `<Toaster/>`, `<LaDialog v-model:open>`, `useConfirm()`, khai báo type cho `$la`.
- `@lovely-alert/svelte` (Svelte 5, mới): `<Toaster/>`, `<Dialog bind:open>`, snippet làm nội dung.
- Web Component: nằm ở `lovely-alert/elements` (không cần package riêng).

---

## 4. Catalog và MCP

**Một nguồn sự thật, sinh tự động, không chép tay:**

- `shared/catalog`: mỗi ví dụ là **một module TypeScript thật** (`examples/<id>.ts` export `meta` + `run()`), được typecheck với core nên không thể dùng option không tồn tại. Bước build trích mã nguồn thành chuỗi và sinh biến thể vanilla/React/Vue/Svelte.
- Bước build sinh `api.json` (JSON Schema của option, từ type của core) → dùng chung cho MCP `validate_options`, `get_api_reference` và trang API của docs.

**`packages/mcp` (`lovely-alert-mcp`):**

- Nâng SDK lên bản hiện hành, chuyển sang `registerTool` có `inputSchema` + `outputSchema`/`structuredContent`; version đọc từ `package.json`.
- Giữ 8 tool nhưng làm thật: `generate_alert` nhận tham số có cấu trúc (loại, tone, framework, input…) và sinh code bằng hàm thuần trong catalog thay cho tìm chuỗi con; `validate_options` kiểm theo JSON Schema (lồng nhau, có gợi ý tên gần đúng); `customize_theme` dùng chung hàm sinh CSS của core.
- Tool mới `migrate_from_0x`: đổi snippet API cũ sang API 1.0.
- **MCP Apps** (`ui://lovely-alert/preview`): tool `preview_alert` hiện popup chạy thật ngay trong khung chat ở host hỗ trợ; host không hỗ trợ thì trả code như thường.
- HTTP: mặc định bind `127.0.0.1`, kiểm `Origin`, giới hạn kích thước body, JSON hỏng trả lỗi rõ ràng.
- Smoke test đưa vào `pnpm test` và CI.

---

## 5. Docs (`apps/docs`)

Astro bản hiện hành + MDX + island React, chuyển trang bằng View Transitions.

- Trang chủ là màn trình diễn chuyển động (bấm nút nào, popup nở từ nút đó).
- Examples chạy **module thật** từ catalog (bỏ `new Function`), có tab theo framework và tô màu cú pháp.
- Playground: CodeMirror 6, chia sẻ qua URL, bắt cả lỗi async.
- Theme builder trực quan (chỉnh token, xem trước, xuất CSS).
- API reference sinh từ `api.json`; trang migration 0.x → 1.0; trang MCP.
- Sửa link gãy khi chạy dưới base path; `typecheck` chạy `astro check` thật.

---

## 6. Hạ tầng

- **Node 24 LTS** cho phát triển và CI (máy hiện là 20.19.0, Node 20 đã hết hỗ trợ từ 04/2026) — user cần cài trước phase 0. `engines` của MCP: `>=22`.
- Build thư viện bằng **tsdown** (ESM + d.ts + IIFE), CSS qua Lightning CSS. Nếu tsdown chưa ổn ở thời điểm làm thì dùng Vite library mode.
- Test: **Vitest browser mode (Playwright)** cho mọi thứ đụng `<dialog>`/popover/animation (jsdom không hỗ trợ, và là lý do test cũ phải tắt hết animation); Vitest thường cho hàm thuần. E2E Playwright trên **Chromium + Firefox + WebKit**, axe, `prefers-reduced-motion`, ảnh chụp so sánh.
- CI thêm: `publint`, `@arethetypeswrong/cli`, ngân sách kích thước theo từng entry (mục tiêu: `confirm` ≤ 5 kB gzip, `toast` ≤ 5 kB, tất cả ≤ 12 kB), smoke MCP. `release.yml` chạy đủ lint/test/build trước khi publish.
- Changesets: gom 6 package vào nhóm `fixed`. Phát hành `1.0.0-beta.x` dưới dist-tag `next` trước, rồi mới `1.0.0`.
- Nâng TypeScript, Biome lên bản hiện hành; thêm `rimraf` còn thiếu hoặc bỏ script `clean`.
- Mọi phiên bản công cụ nêu trên sẽ được kiểm lại bằng `npm view` lúc thực hiện, không tin số trong kế hoạch này.

---

## 7. Lộ trình

Mỗi phase kết thúc bằng cổng: lint + typecheck + test + build xanh. Mọi lệnh git (tạo nhánh `rewrite/v1`, commit, tag) do user tự chạy; tôi chỉ soạn lệnh.

| Phase | Nội dung | Xong khi |
|---|---|---|
| 0. Nền | Nâng toolchain, dựng khung package mới, CI mới, thay `PLAN.md` cũ (đã lỗi thời) bằng kế hoạch này | Monorepo rỗng build + CI xanh |
| 1. Spike | Ba rủi ro ở mục 2, trong `packages/core/dev` | Chốt được cách làm trên 3 engine |
| 2. Dialog | scope, `<dialog>` controller, content an toàn, `alert/confirm/dialog`, morph, token + CSS layer, theme sáng/tối | Test browser + axe xanh |
| 3. Toast | store, viewport, stack, pill ↔ thẻ, swipe, promise, update, queue | Test browser xanh, gồm animation thoát thật |
| 4. Form + sheet | `prompt/form`, validate + Standard Schema, input giàu (subpath), `steps()`, sheet kéo được | Test xanh trên viewport mobile |
| 5. Phụ trợ | skin `glass`/`minimal`, theme define/export, effects, i18n en/vi, custom elements, bản IIFE | Ngân sách kích thước đạt |
| 6. Wrapper | React, Vue, Svelte + test | Test browser từng wrapper xanh |
| 7. Catalog + MCP | ví dụ dạng module, `api.json`, MCP mới, MCP Apps | Smoke MCP + test catalog xanh |
| 8. Docs | Site mới, playground, theme builder, API, migration | `astro check` + e2e xanh |
| 9. Phát hành | Hardening đa trình duyệt, `MIGRATION.md`, CHANGELOG, README, beta → 1.0.0 | User duyệt GUI rồi tự publish |

Phase 2–5 là đường găng; 6, 7, 8 phụ thuộc core nhưng độc lập với nhau.

---

## 8. Kiểm chứng

- `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm check:dist` sau mỗi phase.
- `pnpm e2e` (3 engine): mở/đóng từng loại overlay, bẫy focus và trả focus, Esc chỉ đóng lớp trên cùng, toast vẫn bấm được khi có modal, vuốt để đóng, reduced-motion, axe không có lỗi serious/critical.
- MCP: smoke in-memory + `initialize` thật qua HTTP; thử `preview_alert` trên một host hỗ trợ MCP Apps.
- Gói phát hành: `publint`, `attw`, cài thử tarball vào một project trống (Vite + React) trước khi tag.
- **Phần mắt người phải duyệt**: cảm giác chuyển động và diện mạo chỉ user đánh giá được trên trình duyệt thật — cuối phase 2, 3, 4, 8 tôi dừng lại để user xem trang dev/docs trước khi đi tiếp.

## Nguồn tham khảo

- [Sileo — toast vật lý, gooey morph](https://github.com/hiaaryan/sileo) · [LogRocket: so sánh thư viện toast 2026 (Sonner, Base UI Toast)](https://blog.logrocket.com/react-toast-libraries-compared-2026/)
- [Base UI Alert Dialog (handle, nested dialogs)](https://base-ui.com/react/components/alert-dialog)
- [`closedby` trên dialog](https://www.oidaisdes.org/blog/dialog-closedby-attribute/) · [Invoker commands](https://utilitybend.com/blog/an-update-on-invokers-invoker-commands-in-html)
- [MCP Apps (blog chính thức)](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/) · [spec ext-apps](https://github.com/modelcontextprotocol/ext-apps/blob/main/specification/2026-01-26/apps.mdx)
- [tsdown: chuyển từ tsup](https://main.tsdown.dev/guide/migrate-from-tsup)
- [Xu hướng UI 2026: Liquid Glass và mặt trái về tương phản](https://www.studioubique.com/ui-ux-design-trends/)
