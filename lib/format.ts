const dateTime = new Intl.DateTimeFormat("th-TH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Bangkok",
});

/** วันเวลาแบบไทย (พ.ศ.) เช่น "2 ธ.ค. 2569 14:30" — กำหนด timeZone ให้ server/client แสดงตรงกัน */
export function formatDateTime(value: Date): string {
  return dateTime.format(value);
}
