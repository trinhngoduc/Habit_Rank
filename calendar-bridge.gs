// Cầu nối Google Calendar cho app Focus — chạy bằng chính tài khoản Google của bạn.
// Cách dùng: script.google.com → Dự án mới → dán file này → ĐỔI "KEY" → Triển khai (Deploy) → Web app:
//   Execute as: Me   |   Who has access: Anyone   → copy đường dẫn kết thúc bằng /exec.
const KEY = 'DOI-MAT-KHAU-NAY';   // đặt một chuỗi bí mật dài, dán cùng chuỗi này vào app

function doPost(e) {
  const q = JSON.parse(e.postData.contents);
  if (q.k !== KEY) return out({ err: 'Sai mật khẩu (KEY)' });
  const cal = CalendarApp.getDefaultCalendar();

  if (q.op === 'list') {
    const evs = cal.getEvents(new Date(q.from), new Date(q.to));
    return out({ ev: evs.map(x => ({ id: x.getId(), t: x.getTitle(), s: +x.getStartTime(), e: +x.getEndTime(), u: +x.getLastUpdated(), ad: x.isAllDayEvent() })) });
  }
  if (q.op === 'put') {
    const r = q.items.map(i => {
      let ev = i.id ? cal.getEventById(i.id) : null;
      if (ev) { ev.setTitle(i.t); ev.setTime(new Date(i.s), new Date(i.e)); }
      else { ev = cal.createEvent(i.t, new Date(i.s), new Date(i.e)); ev.addPopupReminder(10); }
      return { b: i.b, id: ev.getId(), u: +ev.getLastUpdated() };
    });
    return out({ r: r });
  }
  if (q.op === 'del') {
    q.ids.forEach(id => { const ev = cal.getEventById(id); if (ev) ev.deleteEvent(); });
    return out({ ok: 1 });
  }
  return out({ err: 'Lệnh không hợp lệ' });
}

function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
