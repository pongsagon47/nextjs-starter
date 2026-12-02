/**
 * แยกข้อความ CSV (RFC 4180) เป็นแถว/ช่อง — รองรับ "…" ที่มี , ขึ้นบรรทัด หรือ "" ข้างใน, CRLF และ BOM ของ Excel
 * ไม่ตัดช่องว่างและไม่แปลงชนิดข้อมูล (ให้ผู้เรียกตรวจเอง) · ข้ามบรรทัดว่าง
 */
export function parseCsv(text: string): string[][] {
  const s = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;

  const endRow = () => {
    row.push(field);
    if (row.some((cell) => cell !== "")) rows.push(row);
    row = [];
    field = "";
  };

  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (s[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      endRow();
    } else field += c;
  }
  if (field !== "" || row.length > 0) endRow();
  return rows;
}
