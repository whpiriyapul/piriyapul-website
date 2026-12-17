const green = "#05583E";
const pale = "#E3F1E1";
const bold = { fontWeight: "bold" };
const cell = (value, style = {}) => ({
  value,
  fontFamily: "Tahoma",
  fontSize: 10,
  textColor: "#12372D",
  align: "center",
  alignVertical: "center",
  borderColor: "#DCE8DF",
  borderStyle: "thin",
  ...style,
});
const left = { align: "left", indent: 1 };

export async function summarySheet({
  rows,
  body,
  totals,
  codes,
  code,
  asOf,
  date,
  age,
  imageFor,
}) {
  const widths = [
    10,
    36,
    16,
    16,
    19,
    13,
    13,
    ...codes.map((c) => Math.max(13, c.length + 4)),
    13,
    13,
    19,
  ];
  const labels = [
    "สินค้า",
    null,
    "วันผลิต",
    "หมดอายุ",
    "อายุคงเหลือ",
    "บาท/หีบ",
    "สต็อก",
    ...codes.map((c) => "ฝ่ายขาย\n" + c),
    "จองรวม",
    "คงเหลือ",
    "มูลค่า (บาท)",
  ];
  const mine = 7 + codes.indexOf(code);
  const data = [
    [
      cell("Piriyapul Export   |   สรุปการจอง", {
        ...left,
        ...bold,
        backgroundColor: green,
        textColor: "#FFFFFF",
        fontSize: 15,
        height: 34,
        columnSpan: 5,
      }),
      null,
      null,
      null,
      null,
      cell("ราคาต่อหีบรวม VAT  ·  อายุคงเหลือ ณ " + date(asOf), {
        ...left,
        backgroundColor: green,
        textColor: "#FFFFFF",
        columnSpan: widths.length - 5,
      }),
      ...Array(widths.length - 6).fill(null),
    ],
    labels.map((label, i) =>
      label === null
        ? null
        : cell(label, {
            ...bold,
            wrap: true,
            height: 38,
            backgroundColor: i === mine ? green : pale,
            textColor: i === mine ? "#FFFFFF" : "#12372D",
            ...(i === 0 ? { ...left, columnSpan: 2 } : {}),
          }),
    ),
  ];
  const images = [];
  for (const [i, p] of rows.entries()) {
    const height = Math.max(56, 14 * p.lots.length + 12);
    const lines = (fn) => (p.lots.length ? p.lots.map(fn).join("\n") : "—");
    const lotStyle = { wrap: true };
    const numbers = body[i].slice(5).map((value, j) => {
      const col = j + 5;
      const end = widths.length - col;
      return cell(value, {
        format: Number.isInteger(value) ? "#,##0" : "#,##0.00",
        ...(col === mine ? { backgroundColor: "#EFF8E9" } : {}),
        ...(end <= 3 ? bold : {}),
        ...(end === 3 ? { textColor: "#C45200" } : {}),
        ...(end === 2 ? { textColor: value <= 20 ? "#BA351B" : green } : {}),
        ...(end === 1 ? { align: "right", indent: 1 } : {}),
      });
    });
    data.push([
      cell("", { height }),
      cell(p.name + "\n" + p.id + " · " + p.pack, {
        ...left,
        ...bold,
        wrap: true,
      }),
      cell(
        lines(([m]) => date(m)),
        lotStyle,
      ),
      cell(
        lines(([, e]) => date(e)),
        { ...lotStyle, ...bold },
      ),
      cell(
        lines(([, e]) => age(e)),
        { ...lotStyle, textColor: green },
      ),
      ...numbers,
    ]);
    const content = await imageFor(p);
    images.push({
      content,
      contentType: "image/png",
      dpi: 96,
      width: 52,
      height: 56,
      anchor: { row: data.length, column: 1 },
      offsetX: 9,
      offsetY: Math.round(((height * 96) / 72 - 56) / 2),
    });
  }
  const footer = { ...bold, backgroundColor: pale, height: 30 };
  data.push([
    cell(totals[1], { ...footer, ...left, columnSpan: 6 }),
    ...Array(5).fill(null),
    ...totals
      .slice(6)
      .map((value) =>
        cell(value, {
          ...footer,
          format: Number.isInteger(value) ? "#,##0" : "#,##0.00",
        }),
      ),
  ]);
  return {
    sheet: "สรุปการจอง",
    data,
    images,
    columns: widths.map((width) => ({ width })),
    stickyRowsCount: 2,
    stickyColumnsCount: 2,
    orientation: "landscape",
    showGridLines: false,
  };
}

export async function thumbnail(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = 156;
  canvas.height = 168;
  const scale = Math.min(canvas.width / img.width, canvas.height / img.height);
  const w = img.width * scale,
    h = img.height * scale;
  canvas
    .getContext("2d")
    .drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("thumbnail"))),
      "image/png",
    ),
  );
}
