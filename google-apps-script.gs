/**
 * Google Apps Script - Lưu xác nhận tham dự (RSVP) & đồng bộ Sổ Lưu Bút từ Google Sheets
 * Thiệp Cưới: Nguyễn Công Trạng & Huỳnh Thị Kim Phụng (09.01.2027)
 *
 * Tính năng:
 * - doPost(e): Nhận dữ liệu RSVP từ website và lưu vào tab "RSVP" (ghi đúng SoNguoi = 0 khi không tham dự).
 * - doGet(e): Trả về danh sách lời chúc mới nhất từ tab "RSVP" để hiển thị trên Sổ Lưu Bút cho mọi khách mời.
 * - Tự động tạo tab "RSVP" và hàng tiêu đề nếu chưa có sẵn.
 *
 * Hướng dẫn triển khai:
 * 1. Tạo Google Sheets (có thể tạo sẵn tab "RSVP" với hàng 1: Timestamp | TenKhach | ThamDu | SoNguoi | LoiChuc).
 * 2. Vào Extensions > Apps Script, dán toàn bộ đoạn mã này vào và lưu lại.
 * 3. Chọn Deploy > New deployment > Type: Web app
 *    - Execute as: Me (Tôi)
 *    - Who has access: Anyone (Bất kỳ ai)
 * 4. Sao chép Web App URL và dán vào WEDDING_CONFIG.googleScriptUrl trong file index.html.
 */

var RSVP_SHEET_NAME = "RSVP";
var RSVP_HEADERS = ["Timestamp", "TenKhach", "ThamDu", "SoNguoi", "LoiChuc"];

function getRsvpSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RSVP_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RSVP_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(RSVP_HEADERS);
  }
  return sheet;
}

function sanitizeCellText_(value, maxLength) {
  var text = String(value === undefined || value === null ? "" : value).trim();
  if (maxLength && text.length > maxLength) {
    text = text.slice(0, maxLength);
  }
  if (text && /^[=+\-@]/.test(text)) {
    text = "'" + text;
  }
  return text;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getRsvpSheet_();
    var data = {};

    if (e && e.postData && e.postData.contents) {
      data = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      data = e.parameter;
    }

    var name = sanitizeCellText_(data.name, 120);
    var attend = sanitizeCellText_(data.attend, 80);
    var wish = sanitizeCellText_(data.wish, 1000);

    var guests;
    var parsedGuests = Number(data.guests);
    if (attend && attend !== "Có tham dự") {
      guests = 0;
    } else if (
      data.guests !== "" &&
      data.guests !== null &&
      data.guests !== undefined &&
      !isNaN(parsedGuests) &&
      parsedGuests >= 0
    ) {
      guests = parsedGuests;
    } else {
      guests = 1;
    }

    sheet.appendRow([new Date(), name, attend, guests, wish]);

    return jsonResponse_({ result: "success" });
  } catch (err) {
    return jsonResponse_({ result: "error", message: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    var sheet = getRsvpSheet_();
    var rawLimit = e && e.parameter && e.parameter.limit ? Number(e.parameter.limit) : 50;
    var limit = !isNaN(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 200) : 50;

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ result: "success", wishes: [] });
    }

    var rows = sheet.getRange(2, 1, lastRow - 1, 5).getValues();
    var wishes = [];

    for (var i = rows.length - 1; i >= 0; i--) {
      if (wishes.length >= limit) break;

      var row = rows[i];
      var rawDate = row[0];
      var name = String(row[1] || "").trim();
      var attend = String(row[2] || "").trim();
      var wish = String(row[4] || "").trim();

      if (!name || !wish) continue;

      var dateStr = "";
      if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
        dateStr = Utilities.formatDate(rawDate, "GMT+7", "dd.MM.yyyy");
      } else if (rawDate) {
        var parsedDate = new Date(rawDate);
        if (!isNaN(parsedDate.getTime())) {
          dateStr = Utilities.formatDate(parsedDate, "GMT+7", "dd.MM.yyyy");
        }
      }

      wishes.push({
        id: "sheet-" + (i + 2),
        name: name,
        wish: wish,
        tag: attend === "Có tham dự" ? "Sẽ tham dự" : "Gửi lời chúc",
        date: dateStr,
        likes: 0
      });
    }

    return jsonResponse_({ result: "success", wishes: wishes });
  } catch (err) {
    return jsonResponse_({ result: "error", message: String(err), wishes: [] });
  }
}
