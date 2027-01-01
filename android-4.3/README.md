# Bản KBOX dành cho Android 4.3 (API 18 - Jelly Bean)

Thư mục `android-4.3/` là bộ mã nguồn **tách riêng hoàn toàn** dành cho các đầu TV Box đời cũ chạy **Android 4.3 (API 18)** — không dùng thư viện AndroidX/Media3/OkHttp mới (vì các thư viện đó yêu cầu Android 5.0+/6.0+), mà dùng trực tiếp Android SDK gốc kèm bản vá **TLS 1.2** để kết nối HTTPS ổn định trên Android 4.3.

## 3 file APK được tách riêng

| STT | Ứng dụng | Module | Package ID | File APK |
| --- | --- | --- | --- | --- |
| 1 | **KBOX Launcher 4.3** | `android-4.3/launcher-boot/` | `com.kbox.launcher.legacy` | `KBoxLauncherBoot-Android43.apk` |
| 2 | **KBOX Karaoke 4.3** | `android-4.3/app/` | `com.kbox.karaoke.legacy` | `KBoxKaraokeTV-Android43.apk` |
| 3 | **KBOX Remote 4.3** | `android-4.3/remote-control/` | `com.kbox.remote.legacy` | `KBoxRemoteControl-Android43.apk` |

## Cách build 3 file APK Android 4.3

### Cách 1: Tự động trên GitHub Actions (Khuyên dùng)
1. Đồng bộ mã nguồn lên repo **`ledanh82-pixel/Appbox`** (nhánh `main`).
2. Vào tab **Actions** → chọn workflow **Build 3 KBOX APKs for Android 4.3 (API 18)**.
3. Chờ build xong → tải 3 file APK tại mục **Artifacts**:
   - `KBoxLauncherBoot-Android43-apk`
   - `KBoxKaraokeTV-Android43-apk`
   - `KBoxRemoteControl-Android43-apk`

### Cách 2: Build trên máy bằng Gradle
```bash
cd android-4.3
gradle :launcher-boot:assembleDebug :app:assembleDebug :remote-control:assembleDebug
```

## Lưu ý thực tế trên Android 4.3
- **Âm thanh SoundCloud**: Phát trực tiếp bằng `MediaPlayer` gốc của Android 4.3 qua TLS 1.2.
- **Video YouTube**: YouTube tự làm mới bài hát mới mỗi lần khởi động ứng dụng; tuy nhiên trình duyệt WebView gốc của Android 4.3 khá cũ — nếu một số video không nhúng phát được trực tiếp trên WebKit đời cũ, hãy điền `API_BASE_URL` tới máy chủ KBOX trong mạng LAN để lấy kết quả nhanh hơn.
- **Icon**: Dùng ảnh PNG gốc (`drawable-xhdpi`) thay vì Vector XML để đảm bảo không bị lỗi đóng ứng dụng trên Android 4.3.
