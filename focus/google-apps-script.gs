/* Focus ↔ Google Calendar (đồng bộ 2 chiều, có màu theo ô Eisenhower).
   Cách dùng: script.google.com → Dự án mới → dán toàn bộ file này → đổi KEY →
   Triển khai > Quản lý bản triển khai > Sửa > Phiên bản mới > Triển khai (Who has access: Anyone).
   Nếu đã có script cũ: thay bằng file này rồi triển khai PHIÊN BẢN MỚI, đường dẫn /exec giữ nguyên. */
const KEY = 'ĐỔI_MẬT_KHẨU_Ở_ĐÂY';          // phải trùng mật khẩu nhập trong app
const CAL_ID = '';                           // để trống = lịch chính; hoặc dán ID lịch riêng

function cal_() { return CAL_ID ? CalendarApp.getCalendarById(CAL_ID) : CalendarApp.getDefaultCalendar(); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doPost(e) {
  try {
    const q = JSON.parse(e.postData.contents);
    if (q.k !== KEY) return out_({ err: 'Sai mật khẩu (KEY)' });
    const cal = cal_();
    if (q.op === 'list') {
      const ev = cal.getEvents(new Date(q.from), new Date(q.to)).map(x => ({
        id: x.getId(), t: x.getTitle(), s: x.getStartTime().getTime(), e: x.getEndTime().getTime(),
        ad: x.isAllDayEvent(), u: x.getLastUpdated().getTime(), col: x.getColor()
      }));
      return out_({ ev });
    }
    if (q.op === 'del') {
      (q.ids || []).forEach(id => { try { const x = cal.getEventById(id); if (x) x.deleteEvent(); } catch (err) {} });
      return out_({ ok: 1 });
    }
    if (q.op === 'put') {
      const r = (q.items || []).map(it => {
        let x = it.id ? cal.getEventById(it.id) : null;
        const st = new Date(it.s), en = new Date(it.e);
        if (x) { x.setTitle(it.t); x.setTime(st, en); } else { x = cal.createEvent(it.t, st, en); }
        if (it.c) x.setColor(String(it.c));   // 11 Tomato · 9 Blueberry · 6 Tangerine · 8 Graphite
        return { b: it.b, id: x.getId(), u: x.getLastUpdated().getTime() };
      });
      return out_({ r });
    }
    return out_({ err: 'op không hợp lệ' });
  } catch (err) { return out_({ err: String(err) }); }
}
