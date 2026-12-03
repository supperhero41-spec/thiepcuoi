/**
 * Google Apps Script - Lưu xác nhận tham dự (RSVP) vào Google Sheets
 * Thiệp Cưới: Nguyễn Công Trạng & Huỳnh Thị Kim Phụng (09.01.2027)
 *
 * Hướng dẫn triển khai:
 * 1. Tạo Google Sheets có tab tên là "RSVP" với hàng 1 gồm các cột:
 *    Timestamp | TenKhach | ThamDu | SoNguoi | LoiChuc
 * 2. Vào Extensions > Apps Script, dán toàn bộ đoạn mã này vào.
 * 3. Chọn Deploy > New deployment > Type: Web app
 *    - Execute as: Me (Tôi)
 *    - Who has access: Anyone (Bất kỳ ai)
 * 4. Sao chép Web App URL và dán vào WEDDING_CONFIG.googleScriptUrl trong file index.html.
 */

function doPost(e) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("RSVP");
  var data = JSON.parse(e.postData.contents);

  sheet.appendRow([
    new Date(),
    data.name || "",
    data.attend || "",
    data.guests || 1,
    data.wish || ""
  ]);

  return ContentService
    .createTextOutput(JSON.stringify({ "result": "success" }))
    .setMimeType(ContentService.MimeType.JSON);
}
