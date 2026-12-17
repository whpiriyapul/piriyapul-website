const header = (value) => ({
  value,
  fontWeight: "bold",
  backgroundColor: "#075137",
  color: "#FFFFFF",
});

export function orderSheets(orders, products) {
  return orders.map((order) => {
    const items = products.filter((p) => order.items[p.id] > 0);
    const quantity = items.reduce((n, p) => n + order.items[p.id], 0);
    const amount = items.reduce((n, p) => n + order.items[p.id] * p.price, 0);
    return {
      sheet: "ใบจอง " + String(order.seq).padStart(3, "0"),
      columns: [12, 18, 32, 18, 14, 18, 20, 38].map((width) => ({ width })),
      data: [
        [header("ใบจอง"), "#" + String(order.seq).padStart(3, "0")],
        ["ฝ่ายขาย", order.sales],
        [
          "วันที่และเวลา (ไทย)",
          new Date(order.placed).toLocaleString("en-GB", {
            timeZone: "Asia/Bangkok",
            hour12: false,
          }),
        ],
        ["หมายเหตุใบจอง", order.note || ""],
        [],
        [
          "ลำดับ",
          "รหัสสินค้า",
          "สินค้า",
          "ขนาดบรรจุ",
          "จำนวน (หีบ)",
          "บาท/หีบ รวม VAT",
          "มูลค่า (บาท)",
          "หมายเหตุสินค้า",
        ].map(header),
        ...items.map((p, i) => [
          i + 1,
          String(p.id),
          p.name,
          p.pack || "",
          order.items[p.id],
          p.price,
          order.items[p.id] * p.price,
          order.line_notes?.[p.id] || "",
        ]),
        [header("รวม"), "", "", "", quantity, "", amount],
      ],
    };
  });
}
