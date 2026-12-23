# KBox Karaoke TV (Native Android · Sạch Logo & Quảng Cáo)

Dự án Android TV gốc viết bằng **Kotlin + Jetpack Media3 ExoPlayer** để phát trực tiếp video Server (Dual-Track Beat/Lời), YouTube (qua server giải mã URL sạch) và SoundCloud **hoàn toàn không logo YouTube, không nút "Video khác", không quảng cáo WebView**.

## Cách lấy file `.apk` tự động trên GitHub (không cần cài Android Studio)
1. Trong Google AI Studio, bấm **GitHub** → nhập **Commit message** → bấm **Push changes to GitHub**.
2. Mở kho GitHub `ledanh82-pixel/Appbox` → chuyển sang tab **Actions**.
3. Chọn workflow **Build Android TV APK** (có thể bấm **Run workflow** để chạy lại bất kỳ lúc nào).
4. Khi chạy xong (màu xanh), cuộn xuống mục **Artifacts** và tải về **KBoxKaraokeTV-debug-apk** (giải nén ra file `app-debug.apk` cài thẳng lên Android TV Box).

## Cách mở bằng Android Studio (nếu muốn tùy biến thêm)
1. Mở Android Studio → **Open** → chọn thư mục `android-tv/`.
2. Chỉnh `API_BASE_URL` trong `app/build.gradle.kts` trỏ về địa chỉ backend của bạn (nơi chạy `/api/youtube/search` và `/api/youtube/stream`).
3. Chọn **Build → Build Bundle(s) / APK(s) → Build APK(s)**.

## Lưu ý nguồn phát YouTube sạch quảng cáo
- Trình phát **Media3 ExoPlayer** cần URL stream video trực tiếp (`.mp4`/`.m3u8`) trả về từ endpoint `/api/youtube/stream?id=<youtubeId>`.
- Bạn có thể copy sẵn mã Node.js `yt-dlp` trong tab **Thiết lập demo → Mục 04** của web app để gắn lên server của bạn.
