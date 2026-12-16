/**
 * Google Apps Script - Lưu RSVP, đồng bộ Sổ Lưu Bút & tra tên khách theo ?id=
 * Thiệp Cưới: Nguyễn Công Trạng & Huỳnh Thị Kim Phụng (09.01.2027)
 *
 * Tính năng:
 * - doPost(e): Nhận dữ liệu RSVP từ website và lưu vào tab "RSVP" (ghi đúng SoNguoi = 0 khi không tham dự).
 * - doGet(e):
 *   + Trả về danh sách lời chúc mới nhất từ tab "RSVP" cho Sổ Lưu Bút.
 *   + Nếu có tham số ?id=1, ?id=2..., tự động tra tên khách ở cột A (hàng id + 1) trong tab "KhachMoi" (hoặc "Khách mời").
 * - Tự động tạo tab "RSVP" và hàng tiêu đề nếu chưa có sẵn.
 *
 * Công thức tạo link mời cho 3 ngày tổ chức (tab KhachMoi - Phương án A chung 1 danh sách):
 *   - Đính hôn (01/01): =IF(A2="", "", "https://congtrang-kimphung.pages.dev/dinh-hon?id=" & (ROW()-1))
 *   - Nhà trai (09/01): =IF(A2="", "", "https://congtrang-kimphung.pages.dev/?id=" & (ROW()-1))
 *   - Báo hỷ (17/01):   =IF(A2="", "", "https://congtrang-kimphung.pages.dev/bao-hy?id=" & (ROW()-1))
 *
 * Hướng dẫn triển khai:
 * 1. Tạo Google Sheets có tab "KhachMoi" (cột A nhập tên khách từ A2) và tab "RSVP" (hàng 1: Timestamp | TenKhach | ThamDu | SoNguoi | LoiChuc | SuKien).
 * 2. Vào Extensions > Apps Script, dán toàn bộ đoạn mã này vào và lưu lại.
 * 3. Chọn Deploy > New deployment (hoặc Manage deployments > Edit > New version) > Type: Web app
 *    - Execute as: Me (Tôi)
 *    - Who has access: Anyone (Bất kỳ ai)
 * 4. Sao chép Web App URL và dán vào WEDDING_CONFIG.googleScriptUrl trong file index.html.
 */

var RSVP_SHEET_NAME = "RSVP";
var RSVP_HEADERS = ["Timestamp", "TenKhach", "ThamDu", "SoNguoi", "LoiChuc", "SuKien"];
var GUEST_SHEET_NAME = "KhachMoi";

function getRsvpSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(RSVP_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(RSVP_SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(RSVP_HEADERS);
  } else if (!String(sheet.getRange(1, 6).getValue() || "").trim()) {
    sheet.getRange(1, 6).setValue("SuKien");
  }
  return sheet;
}

function normalizeSheetKey_(str) {
  var text = String(str === undefined || str === null ? "" : str);
  if (typeof text.normalize === "function") {
    text = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  return text
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function getGuestSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(GUEST_SHEET_NAME);
  if (sheet) return sheet;

  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (normalizeSheetKey_(sheets[i].getName()) === "khachmoi") {
      return sheets[i];
    }
  }
  return null;
}

function lookupGuestById_(rawId) {
  var idStr = String(rawId === undefined || rawId === null ? "" : rawId).trim();
  if (!/^\d+$/.test(idStr)) return "";

  var idNum = Number(idStr);
  if (idNum < 1) return "";

  var sheet = getGuestSheet_();
  if (!sheet) return "";

  var targetRow = idNum + 1;
  if (targetRow > sheet.getLastRow()) return "";

  var rawName = sheet.getRange(targetRow, 1).getValue();
  return String(rawName === undefined || rawName === null ? "" : rawName)
    .trim()
    .slice(0, 80);
}

function getAllGuestsMap_() {
  var sheet = getGuestSheet_();
  if (!sheet) return {};

  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return {};

  var values = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  var map = {};
  for (var i = 0; i < values.length; i++) {
    var name = String(values[i][0] === undefined || values[i][0] === null ? "" : values[i][0])
      .trim()
      .slice(0, 80);
    if (name) {
      map[String(i + 1)] = name;
    }
  }
  return map;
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
    var eventName = sanitizeCellText_(data.event, 80);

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

    sheet.appendRow([new Date(), name, attend, guests, wish, eventName]);

    return jsonResponse_({ result: "success" });
  } catch (err) {
    return jsonResponse_({ result: "error", message: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  try {
    var action = e && e.parameter && e.parameter.action ? String(e.parameter.action).trim().toLowerCase() : "";
    var guestId = e && e.parameter && e.parameter.id ? String(e.parameter.id).trim() : "";
    var guestName = guestId ? lookupGuestById_(guestId) : "";

    if (action === "guests") {
      return jsonResponse_({
        result: "success",
        guest: guestName,
        guests: getAllGuestsMap_()
      });
    }

    var sheet = getRsvpSheet_();
    var rawLimit = e && e.parameter && e.parameter.limit ? Number(e.parameter.limit) : 50;
    var limit = !isNaN(rawLimit) && rawLimit > 0 ? Math.min(Math.floor(rawLimit), 200) : 50;

    var lastRow = sheet.getLastRow();
    if (lastRow <= 1) {
      return jsonResponse_({ result: "success", guest: guestName, wishes: [] });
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

    return jsonResponse_({ result: "success", guest: guestName, wishes: wishes });
  } catch (err) {
    return jsonResponse_({ result: "error", message: String(err), guest: "", wishes: [] });
  }
}
