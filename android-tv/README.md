# Hướng dẫn xuất 3 file APK KBOX

Thư mục `android-tv/` đã được tách sẵn thành **3 module độc lập** để build thành **3 file APK riêng biệt**:

| STT | Tên ứng dụng | Thư mục module | Package ID | File APK xuất ra | Thiết bị cài đặt |
| --- | --- | --- | --- | --- | --- |
| 1 | **KBOX Launcher Boot** | `android-tv/launcher-boot/` | `com.kbox.launcher` | `KBoxLauncherBoot-latest.apk` | Android TV Box (làm màn hình chính khi khởi động) |
| 2 | **KBOX Karaoke (Ứng dụng)** | `android-tv/app/` | `com.kbox.karaoke` | `KBoxKaraokeTV-latest.apk` | Android TV Box (ứng dụng hát karaoke chính) |
| 3 | **KBOX Remote Control** | `android-tv/remote-control/` | `com.kbox.remote` | `KBoxRemoteControl-latest.apk` | Điện thoại / máy tính bảng Android |

---

## Cách 1: Build tự động 3 file APK trên GitHub Actions (Khuyên dùng)

1. Đồng bộ mã nguồn lên GitHub repo **`ledanh82-pixel/Appbox`** (nhánh `main`).
2. Vào tab **Actions** → chọn workflow **Build 3 KBOX APKs (Launcher Boot, App, Remote Control)**.
3. Chờ chạy xong (hoặc bấm **Run workflow** để chạy thủ công).
4. Vào mục **Releases → latest-apk** (hoặc phần **Artifacts** cuối trang Actions) để tải về đủ **3 file APK**:
   - `KBoxLauncherBoot-latest.apk`
   - `KBoxKaraokeTV-latest.apk`
   - `KBoxRemoteControl-latest.apk`

---

## Cách 2: Build từng file APK trên Android Studio

1. Mở Android Studio → **Open** → chọn thư mục `android-tv/`.
2. Chờ Gradle đồng bộ 3 module: `launcher-boot`, `app`, `remote-control`.
3. Ở thanh **Build → Build Bundle(s) / APK(s) → Build APK(s)** hoặc chọn từng module trên thanh Run Configuration để xuất từng APK:
   - `launcher-boot/build/outputs/apk/debug/launcher-boot-debug.apk`
   - `app/build/outputs/apk/debug/app-debug.apk`
   - `remote-control/build/outputs/apk/debug/remote-control-debug.apk`

---

## Cách 3: Build bằng dòng lệnh Gradle (Terminal)

Chạy trong thư mục `android-tv/`:

```bash
# Build cả 3 file APK cùng lúc
gradle :launcher-boot:assembleDebug :app:assembleDebug :remote-control:assembleDebug

# Hoặc build riêng từng file
gradle :launcher-boot:assembleDebug     # 1. Launcher Boot
gradle :app:assembleDebug               # 2. Ứng dụng chính
gradle :remote-control:assembleDebug    # 3. KBOX Remote Control
```

---

## Thứ tự cài đặt & sử dụng

1. Trên **Android TV Box**: cài `KBoxKaraokeTV-latest.apk` trước, sau đó cài `KBoxLauncherBoot-latest.apk` (nếu muốn đặt làm Launcher mặc định khi mở nguồn, chọn **KBOX Launcher Boot → Luôn luôn**).
2. Trên **điện thoại Android** (cùng Wi-Fi với TV Box): cài `KBoxRemoteControl-latest.apk`, bấm **Kết nối**, nhập địa chỉ IP:8765 hiện trên màn hình TV (hoặc dán link từ mã QR) và mã PIN nếu có.
