import { ChevronRight, Trash2 } from "lucide-react";
import logo from "./piriyapul.png";
import { orderSheets } from "./order-export";
const images = import.meta.glob("./img/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});
import React, { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Search,
  UserRound,
  History,
  Download,
  CalendarDays,
  Minus,
  Plus,
  Check,
  X,
  ArrowRight,
  ChevronDown,
  ShoppingBag,
  CheckCircle2,
  Clock3,
  LogOut,
  PackageOpen,
} from "lucide-react";
import {
  rpc,
  invite,
  watch,
  cancelOrder,
  setProductActive,
  setProductStock,
  managerLogin,
  managerLogout,
} from "./db";
import "@fontsource/noto-sans-thai/400.css";
import "@fontsource/noto-sans-thai/600.css";
import "@fontsource/noto-sans-thai/700.css";
import "./style.css";
const fmt = (n) => n.toLocaleString("en-US"),
  baht = (n) => "฿" + fmt(n),
  date = (s) => s.split("-").reverse().join("/"),
  sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const thaiDate = (s) =>
  new Date(s).toLocaleDateString("en-GB", { timeZone: "Asia/Bangkok" });
const thaiClock = (s) =>
  new Date(s).toLocaleTimeString("en-GB", {
    timeZone: "Asia/Bangkok",
    hour12: false,
  });
const time = (s) =>
  new Date(s).toLocaleString("en-GB", {
    timeZone: "Asia/Bangkok",
    hour12: false,
  });
const today = () => new Date(Date.now() + 25200000).toISOString().slice(0, 10);
const days = (s) =>
  Math.round((Date.parse(s) - Date.parse(today())) / 86400000);
const age = (s) => (days(s) < 0 ? "หมดอายุแล้ว" : "เหลือ " + fmt(days(s)) + " วัน");
const brand = (
  <strong className="brand">
    <img src={logo} alt="พิริยพูล" />
    Piriyapul Export
  </strong>
);
const picture = (p) => (
  <img alt={p.name} src={images["./img/" + p.id + ".png"]} />
);
const total = (a, c) => sum(a, (p) => (c[p.id] || 0) * p.price);
function Modal({ children, close, title, className }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog
      className={className}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row">
        <h2>{title}</h2>
        <button aria-label="ปิด" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function App() {
  const [code, setCode] = state(""),
    [info, setInfo] = state(null),
    [error, err] = state(""),
    [busy, setBusy] = state(false),
    [view, go] = state(""),
    [page, tab] = state(0),
    [filter, brandFilter] = state(""),
    [q, search] = state(""),
    [cart, set] = state({}),
    [sort, reverse] = state(false),
    [pending, hold] = state(null);
  const [focused, focus] = state(null);
  const [orderNote, setOrderNote] = state("");
  const [itemNotes, setItemNotes] = state({});
  const [manager, setManager] = state(null);
  const [login, showLogin] = state(false);
  function leaveManager() {
    if (manager) managerLogout(manager.token);
    setManager(null);
    tab(0);
    showLogin(false);
  }
  useEffect(() => {
    if (!manager) return;
    const timer = setTimeout(
      leaveManager,
      Math.max(0, Date.parse(manager.expires) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [manager]);
  const summary = page === 1;
  const key = "pyp:" + invite + ":" + code;
  const refresh = async () => {
    try {
      let data = await rpc(code);
      setInfo((old) => (old?.version > data.version ? old : data));
      err("");
    } catch (e) {
      err(
        e.message === "link"
          ? "ลิงก์ไม่ถูกต้อง กรุณาเปิดลิงก์ฉบับเต็ม"
          : "เชื่อมต่อไม่สำเร็จ กรุณาตรวจอินเทอร์เน็ตแล้วลองใหม่",
      );
    }
  };
  useEffect(() => {
    if (info) return watch(refresh);
  }, [!!info]);
  async function enter(e) {
    e.preventDefault();
    setBusy(true);
    await refresh();
    setBusy(false);
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(key) || "null");
    } catch {}
    if (saved) {
      hold(saved);
      set(saved.cart);
      setOrderNote(saved.order_note || "");
      setItemNotes(saved.item_notes || {});
      go("review");
    }
  }
  if (!info)
    return (
      <main className="welcome">
        <form onSubmit={enter}>
          {brand}
          <div className="hero">
            {["62757998", "64914484", "69765087"].map((id) => (
              <img key={id} src={images["./img/" + id + ".png"]} alt="" />
            ))}
          </div>
          <h1>จองสินค้าส่งออก</h1>
          <p>เลือกสินค้า LUX และ Vaseline สำหรับฝ่ายขาย</p>
          {invite ? (
            <>
              <label htmlFor="code">รหัสฝ่ายขาย</label>
              <div className="field">
                <UserRound />
                <input
                  id="code"
                  autoFocus
                  inputMode="numeric"
                  pattern="[0-9]{1,10}"
                  required
                  maxLength="10"
                  placeholder="เช่น 811"
                  value={code}
                  disabled={busy}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                />
              </div>
              <button className="primary" disabled={busy}>
                {busy ? "กำลังโหลด…" : "ดูรายการสินค้า"}
                <ArrowRight />
              </button>
            </>
          ) : (
            <p>กรุณาเปิดลิงก์ฉบับเต็มจากผู้ดูแลฝ่ายขาย</p>
          )}
          <small role="alert">{error}</small>
        </form>
      </main>
    );
  const { products, orders } = info;
  const catalog = products.filter((p) => p.active !== false);
  const brands = [...new Set(catalog.map((p) => p.name.trim().split(/\s+/)[0]))].sort();
  const visibleFilter = brands.includes(filter) ? filter : "";
  const rows = catalog.filter(
    (p) =>
      p.name.startsWith(visibleFilter) &&
      (p.name + " " + p.id + " " + p.pack)
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  const selected = products.filter((p) => cart[p.id]),
    count = sum(selected, (p) => cart[p.id]),
    amount = total(selected, cart);
  const left = (p) => p.stock - p.booked;
  const over = selected.some((p) => p.active === false || cart[p.id] > left(p));
  const codes = [...new Set([code, ...orders.map((o) => o.sales)])].sort();
  const by = (p, c) =>
    sum(orders, (o) => (o.sales === c ? o.items[p.id] || 0 : 0));
  const update = (p, n) => {
    if (!pending)
      set({ ...cart, [p.id]: Math.min(99999, Math.max(0, Number(n) || 0)) });
  };
  function history(p = null) {
    focus(p);
    go("history");
    reverse(false);
  }
  const close = () => {
    if (!busy) go("");
  };
  async function confirm() {
    if (busy) return;
    setBusy(true);
    const order = pending || {
      request_id: crypto.randomUUID(),
      order_note: orderNote.trim(),
      item_notes: Object.fromEntries(
        selected
          .filter((p) => itemNotes[p.id]?.trim())
          .map((p) => [p.id, itemNotes[p.id].trim()]),
      ),
      cart: Object.fromEntries(selected.map((p) => [p.id, cart[p.id]])),
    };
    try {
      hold(order);
      try {
        localStorage.setItem(key, JSON.stringify(order));
      } catch {}
      const seq = await rpc(code, order);
      try {
        localStorage.removeItem(key);
      } catch {}
      hold(null);
      set({});
      setOrderNote("");
      setItemNotes({});
      go("ok" + seq);
      await refresh();
    } catch (e) {
      if (
        ["stock", "invalid", "cancelled", "invalid_notes", "inactive"].includes(
          e.message,
        )
      ) {
        try {
          localStorage.removeItem(key);
        } catch {}
        hold(null);
        await refresh();
        if (e.message === "invalid_notes") {
          err("กรุณาตรวจสอบความยาวของหมายเหตุ");
          return;
        }
        if (e.message === "inactive") {
          go("");
          err("มีสินค้าปิดรับจอง กรุณาตรวจสอบตะกร้า");
          return;
        }
        go(e.message === "cancelled" ? "cancelled" : "stock");
      } else err("ยังตรวจสอบผลไม่ได้ กดยืนยันซ้ำด้วยเลขคำขอเดิมได้โดยไม่จองซ้ำ");
    } finally {
      setBusy(false);
    }
  }
  const body = rows.map((p) => [
    p.id,
    p.name,
    p.pack,
    p.lots.length ? date(p.lots[0][1]) : "ไม่มีข้อมูล",
    p.lots.length ? days(p.lots[0][1]) : "—",
    p.price,
    p.stock,
    ...codes.map((c) => by(p, c)),
    p.booked,
    left(p),
    p.booked * p.price,
  ]);
  const totals = [
    "",
    "รวม " + rows.length + " รายการ",
    "",
    "",
    "",
    "",
    ...Array.from({ length: codes.length + 4 }, (_, i) =>
      sum(body, (r) => r[i + 6]),
    ),
  ];
  async function excel() {
    try {
      const { default: write } = await import("write-excel-file/browser");
      const { summarySheet, thumbnail } = await import("./summary-export");
      const asOf = today();
      const sheet = await summarySheet({
        rows, body, totals, codes, code, asOf, date, age,
        imageFor: (p) => thumbnail(images["./img/" + p.id + ".png"]),
      });
      await write([sheet]).toFile("PYP-" + asOf + ".xlsx");
    } catch (e) {
      err("ส่งออกไม่สำเร็จ กรุณาลองใหม่");
    }
  }
  const log = orders.filter((o) => !focused || o.items[focused.id]);
  if (sort) log.reverse();
  return (
    <>
      <header>
        <div className="wrap">
          {brand}
          <nav>
            {["จองสินค้า", "สรุปการจอง", "รายการจอง", "จัดการสินค้า"].map(
              (name, i) => (
                <button
                  key={name}
                  className={page === i ? "active" : ""}
                  onClick={() => {
                    if (i === 3) {
                      if (!manager) showLogin(true);
                      return;
                    }
                    if (manager) {
                      managerLogout(manager.token);
                      setManager(null);
                    }
                    tab(i);
                    search("");
                    brandFilter("");
                    window.scrollTo(0, 0);
                  }}
                >
                  {name}
                </button>
              ),
            )}
          </nav>
          <button className="user" onClick={() => go("user")}>
            <UserRound size={18} />
            ฝ่ายขาย {code}
            <ChevronDown size={16} />
          </button>
        </div>
      </header>
      <main className="wrap">
        {page === 3 ? (
          <ProductManager
            products={products}
            refresh={refresh}
            token={manager?.token}
            expired={leaveManager}
            logout={leaveManager}
          />
        ) : page === 2 ? (
          <OrderList
            orders={orders}
            products={products}
            refresh={refresh}
            error={error}
          />
        ) : (
          <>
            <div className="row title">
              <div>
                <h1>{summary ? "สรุปการจอง" : "จองสินค้า"}</h1>
                <small>ราคาต่อหีบรวม VAT · อายุคงเหลือ ณ {date(today())}</small>
              </div>
              {summary && (
                <div className="tools">
                  <button className="primary" onClick={() => history()}>
                    <History />
                    ลำดับการจอง
                  </button>
                  <button
                    className="outline"
                    disabled={!rows.length}
                    onClick={excel}
                  >
                    <Download />
                    ส่งออก Excel
                  </button>
                </div>
              )}
              <div className="filters">
                <div className="field">
                  <Search />
                  <input
                    type="search"
                    placeholder="ค้นหาชื่อหรือรหัสสินค้า"
                    value={q}
                    onChange={(e) => search(e.target.value)}
                  />
                </div>
                {["", ...brands].map((f) => (
                  <button
                    key={f}
                    onClick={() => brandFilter(f)}
                    className={visibleFilter === f ? "primary" : "outline"}
                  >
                    {f || "ทั้งหมด " + fmt(catalog.length)}
                  </button>
                ))}
              </div>
            </div>
            {error && (
              <button className="warn" onClick={refresh}>
                {error} · โหลดใหม่
              </button>
            )}
            {page === 0 && !pending && selected.some((p) => p.active === false) && (
              <div className="warn" role="alert">
                มีสินค้าที่เลือกไว้ปิดรับจองแล้ว
                <button
                  className="outline"
                  onClick={() => set(Object.fromEntries(
                    Object.entries(cart).filter(([id]) => products.some((p) => p.id === id && p.active !== false)),
                  ))}
                >
                  นำสินค้าที่ปิดรับจองออก
                </button>
              </div>
            )}
            {!rows.length ? (
              <center>
                <PackageOpen />
                <p>ไม่พบสินค้า</p>
                <button
                  onClick={() => {
                    search("");
                    brandFilter("");
                  }}
                >
                  ล้างตัวกรอง
                </button>
              </center>
            ) : summary ? (
              <div className="sheet">
                <table>
                  <thead>
                    <tr>
                      {[
                        "สินค้า",
                        "หมดอายุเร็วสุด",
                        "บาท/หีบ",
                        "สต็อก",
                        ...codes,
                        "จองรวม",
                        "คงเหลือ",
                        "มูลค่า (บาท)",
                      ].map((c) => (
                        <th key={c} className={c === code ? "me" : ""}>
                          {codes.includes(c) && (
                            <small>
                              ฝ่ายขาย
                              <br />
                            </small>
                          )}
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((p, i) => (
                      <tr key={p.id}>
                        <td>
                          <button
                            className="product"
                            onClick={() => history(p)}
                          >
                            {picture(p)}
                            <span>
                              {p.name}
                              <small>
                                {p.id} · {p.pack} · <Clock3 size={13} /> ดูลำดับ
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <button className="expiry" onClick={() => go(p)}>
                            {body[i][3]}
                            <small>
                              {p.lots.length ? age(p.lots[0][1]) : ""}
                            </small>
                          </button>
                        </td>
                        {body[i].slice(5).map((v, j) => (
                          <td
                            key={j}
                            className={codes[j - 2] === code ? "me" : ""}
                          >
                            <span
                              className={
                                j === codes.length + 3 && v <= 20 ? "warn" : ""
                              }
                            >
                              {fmt(v)}
                            </span>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td>{totals[1]}</td>
                      <td></td>
                      <td></td>
                      {totals.slice(6).map((v, i) => (
                        <td key={i}>{fmt(v)}</td>
                      ))}
                    </tr>
                  </tfoot>
                </table>
              </div>
            ) : (
              <section>
                {rows.map((p) => {
                  const n = cart[p.id] || 0,
                    s = p.lots[0]?.[1];
                  return (
                    <article key={p.id} className={n ? "chosen" : ""}>
                      <div className={"photo c" + (products.indexOf(p) % 5)}>
                        {picture(p)}
                        {left(p) <= 20 && (
                          <b className="warn">
                            {left(p) ? "เหลือน้อย" : "จองเต็ม"}
                          </b>
                        )}
                      </div>
                      <div className="desc">
                        <h3>{p.name}</h3>
                        <small>
                          {p.pack}　|　{p.id}
                        </small>
                        <strong className="price">
                          {baht(p.price)} <small>/ หีบ (รวม VAT)</small>
                        </strong>
                        <button className="lot" onClick={() => go(p)}>
                          <CalendarDays />
                          <span>
                            <small>
                              {s ? "หมดอายุเร็วสุด " + date(s) : "วันหมดอายุ"}
                            </small>
                            {s ? age(s) : "ไม่มีข้อมูล"}
                          </span>
                          <ChevronDown size={16} />
                        </button>
                      </div>
                      <div className="stock">
                        {["ทั้งหมด", "จองแล้ว", "คงเหลือ"].map((t, i) => (
                          <div key={t}>
                            <small>{t}</small>
                            {fmt([p.stock, p.booked, left(p)][i])}
                          </div>
                        ))}
                      </div>
                      <div className="step">
                        <button
                          aria-label={"ลด " + p.name}
                          disabled={!n || !!pending}
                          onClick={() => update(p, n - 1)}
                        >
                          <Minus />
                        </button>
                        <input
                          aria-label={"จำนวน " + p.name}
                          inputMode="numeric"
                          disabled={
                            !!pending || p.active === false || (!left(p) && !n)
                          }
                          value={n || ""}
                          placeholder="0"
                          onChange={(e) => {
                            if (/^\d{0,5}$/.test(e.target.value))
                              update(p, e.target.value);
                          }}
                        />
                        <button
                          aria-label={"เพิ่ม " + p.name}
                          disabled={
                            p.active === false || n >= left(p) || !!pending
                          }
                          onClick={() => update(p, n + 1)}
                        >
                          <Plus />
                        </button>
                      </div>
                      <div className={n > left(p) ? "line warn" : "line"}>
                        {p.active === false
                          ? "ปิดรับจองแล้ว กรุณาลดจำนวนเป็น 0"
                          : n > left(p)
                            ? "เกินสต็อก เหลือ " + fmt(left(p)) + " หีบ"
                            : "รวม " + baht(n * p.price)}
                      </div>
                    </article>
                  );
                })}
              </section>
            )}
          </>
        )}
      </main>
      {login && (
        <ManagerLogin
          close={() => showLogin(false)}
          success={(session) => {
            setManager(session);
            showLogin(false);
            tab(3);
            window.scrollTo(0, 0);
          }}
        />
      )}
      {page === 0 && (
        <footer>
          <div className="wrap">
            <div>
              <ShoppingBag />
              {selected.length} รายการ · {fmt(count)} หีบ
            </div>
            <div>
              <small>มูลค่ารวม (รวม VAT)</small>
              <b>{baht(amount)}</b>
            </div>
            <button
              disabled={!count}
              className="orange"
              onClick={() => go("review")}
            >
              <Check />
              {pending ? "ตรวจผลการจอง" : "ยืนยันการจอง"}
            </button>
          </div>
        </footer>
      )}
      {view === "review" && (
        <Modal
          className="review"
          title={"ตรวจสอบการจอง · " + code}
          close={close}
        >
          <div className="review-scroll">
            <ol aria-label="รายการสินค้าที่จอง">
              {selected.map((p, index) => (
                <li key={p.id}>
                  <span className="item-number" aria-hidden="true">
                    {index + 1}
                  </span>
                  <span>
                    {p.name}
                    <small>
                      {fmt(cart[p.id])} หีบ × {baht(p.price)}
                    </small>
                    {cart[p.id] > left(p) && (
                      <small className="warn">เหลือ {fmt(left(p))} หีบ</small>
                    )}
                  </span>
                  <b>{baht(cart[p.id] * p.price)}</b>
                  <input
                    type="text"
                    className="line-note"
                    aria-label={"หมายเหตุ " + p.name}
                    placeholder="หมายเหตุสินค้านี้ (ถ้ามี)"
                    maxLength={200}
                    disabled={!!pending || busy}
                    value={itemNotes[p.id] || ""}
                    onChange={(e) =>
                      setItemNotes({ ...itemNotes, [p.id]: e.target.value })
                    }
                  />
                </li>
              ))}
            </ol>
            <label className="booking-note">
              หมายเหตุใบจอง
              <input
                type="text"
                maxLength={500}
                placeholder="หมายเหตุเพิ่มเติม (ถ้ามี)"
                value={orderNote}
                disabled={!!pending || busy}
                onChange={(e) => setOrderNote(e.target.value)}
              />
            </label>
          </div>
          <div className="review-total">
            <h3 className="row">
              รวม {fmt(count)} หีบ <b>{baht(amount)}</b>
            </h3>
            <small>ระบบจัดลำดับเมื่อยืนยันสำเร็จตามเวลาไทย</small>
            {pending && !busy && <p>กดยืนยันเพื่อตรวจผลคำขอเดิม ระบบจะไม่จองซ้ำ</p>}
            {error && <p className="warn">{error}</p>}
            <div className="row">
              <button disabled={busy} onClick={close}>
                {pending ? "ปิด" : "แก้ไข"}
              </button>
              <button
                className="primary"
                disabled={busy || (over && !pending)}
                onClick={confirm}
              >
                {busy ? "กำลังบันทึก…" : "ยืนยันการจอง"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {view === "cancelled" && (
        <Modal title="ใบจองนี้ถูกยกเลิกแล้ว" close={close}>
          <p>คำขอเดิมถูกยกเลิกแล้ว ระบบไม่ได้จองซ้ำ</p>
        </Modal>
      )}
      {view === "stock" && (
        <Modal title="จำนวนคงเหลือเปลี่ยนไป" close={close}>
          <p>ยังไม่มีการจอง กรุณาตรวจสอบจำนวนอีกครั้ง</p>
          <button className="primary" onClick={close}>
            แก้ไขจำนวน
          </button>
        </Modal>
      )}
      {typeof view === "object" && (
        <Modal title={view.name} close={close}>
          <p>วันผลิตและวันหมดอายุ · {view.id}</p>
          {view.lots.length ? (
            <>
              <div className="row">
                <b>วันผลิต</b>
                <b>หมดอายุ</b>
                <b>อายุคงเหลือ</b>
              </div>
              {view.lots.map(([m, e]) => (
                <p key={e} className="row">
                  <span>{date(m)}</span>
                  <span>{date(e)}</span>
                  {age(e)}
                </p>
              ))}
              <small>สต็อกรวมทุกล็อต ไม่ระบุจำนวนแยกตามวันหมดอายุ</small>
            </>
          ) : (
            <p>ไม่มีข้อมูลวันที่ในไฟล์สินค้า</p>
          )}
        </Modal>
      )}
      {view === "user" && (
        <Modal title={"ฝ่ายขาย " + code} close={close}>
          <button
            onClick={() => {
              tab(1);
              history();
            }}
          >
            <History />
            ลำดับการจอง
          </button>
          <button onClick={() => location.reload()}>
            <LogOut />
            เปลี่ยนรหัสฝ่ายขายและล้างตะกร้า
          </button>
        </Modal>
      )}
      {String(view).startsWith("ok") && (
        <Modal title="ยืนยันการจองแล้ว" close={close}>
          <CheckCircle2 />
          <h2>ลำดับ #{view.slice(2)}</h2>
          <p>ฝ่ายขาย {code}</p>
          <button
            className="primary"
            onClick={() => {
              tab(1);
              history();
              reverse(true);
            }}
          >
            ดูลำดับการจอง
          </button>
        </Modal>
      )}
      {view === "history" && (
        <Modal title={focused?.name || "ลำดับการจอง"} close={close}>
          <div className="row">
            <small>เวลาประเทศไทย · {log.length} ใบจอง</small>
            <button onClick={() => reverse(!sort)}>
              {sort ? "ล่าสุดก่อน" : "เก่าสุดก่อน"} ⇅
            </button>
          </div>
          {!log.length && <p>ยังไม่มีการจอง</p>}
          {log.map((o) => {
            let ps = products.filter(
              (p) => o.items[p.id] && (!focused || p.id === focused.id),
            );
            return (
              <details key={o.seq}>
                <summary>
                  <b>
                    #{o.seq} · ฝ่ายขาย {o.sales}
                  </b>
                  　{fmt(sum(ps, (p) => o.items[p.id]))} หีบ ·{" "}
                  {baht(total(ps, o.items))}
                  <small>{time(o.placed)}</small>
                </summary>
                {ps.map((p) => (
                  <p key={p.id} className="row">
                    {p.name}
                    <span>{fmt(o.items[p.id])} หีบ</span>
                  </p>
                ))}
              </details>
            );
          })}
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);

const orderId = (n) => "#" + String(n).padStart(3, "0");
function OrderList({ orders, products, refresh, error }) {
  const [target, ask] = state(null);
  const [query, find] = state(""),
    [latest, sort] = state(true),
    [id, select] = state(null),
    [note, message] = state("");
  const rows = orders.filter(
    (o) =>
      o.sales.includes(query.trim()) || orderId(o.seq).includes(query.trim()),
  );
  if (latest) rows.reverse();
  async function exportOrders() {
    try {
      const { default: write } = await import("write-excel-file/browser");
      await write(orderSheets(rows, products)).toFile("Piriyapul-Orders-" + today() + ".xlsx");
      message("ส่งออก Excel แล้ว");
    } catch {
      message("ส่งออก Excel ไม่สำเร็จ กรุณาลองใหม่");
    }
  }
  const current = rows.find((o) => o.seq === id);
  const count = (o) => sum(Object.values(o.items), (n) => n);
  const [mobile, resize] = state(
    () => matchMedia("(max-width: 1050px), (max-height: 650px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width: 1050px), (max-height: 650px)");
    const change = () => resize(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  const panel = useRef(null);
  React.useLayoutEffect(() => {
    const el = panel.current;
    if (!el) return;
    const fit = () => {
      const top = Math.max(90, el.getBoundingClientRect().top);
      el.style.maxHeight = Math.max(0, window.innerHeight - top - 14) + "px";
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el.parentElement);
    window.addEventListener("resize", fit);
    window.addEventListener("scroll", fit, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", fit);
      window.removeEventListener("scroll", fit);
    };
  }, [current?.seq, mobile, error, note]);
  const close = () => select(null);
  const details = current && (
    <>
      <div className="row">
        <strong>ฝ่ายขาย {current.sales}</strong>
        <span className="approved">
          <CheckCircle2 />
          ยืนยันแล้ว
        </span>
      </div>
      <small>{time(current.placed)} น. · เวลาไทย</small>
      <div className="detail-scroll" key={current.seq} tabIndex={0}>
        {current.note && (
          <div className="show-note">
            <b>หมายเหตุใบจอง</b>
            <br />
            {current.note}
          </div>
        )}
        <ol aria-label="สินค้าในใบจอง">
          {products
            .filter((p) => current.items[p.id])
            .map((p, i) => (
              <li key={p.id}>
                <span className="item-number">{i + 1}</span>
                {picture(p)}
                <div>
                  {p.name}
                  <small>
                    {fmt(current.items[p.id])} หีบ × {baht(p.price)}
                  </small>
                </div>
                <b>{baht(current.items[p.id] * p.price)}</b>
                {current.line_notes?.[p.id] && (
                  <div className="show-note">
                    <b>หมายเหตุ </b>
                    {current.line_notes[p.id]}
                  </div>
                )}
              </li>
            ))}
        </ol>
      </div>
      <div className="row order-value">
        <strong>รวม {fmt(count(current))} หีบ</strong>
        <b>
          {baht(total(products, current.items))}
          <small>รวม VAT</small>
        </b>
      </div>
      <button className="danger" onClick={() => ask(current)}>
        <Trash2 size={17} />
        ลบใบจอง · เฉพาะผู้ดูแล
      </button>
    </>
  );
  return (
    <div className="orders">
      {target && (
        <CancelDialog
          order={target}
          amount={total(products, target.items)}
          count={count(target)}
          close={() => ask(null)}
          done={async (result) => {
            message(
              result === "ok"
                ? "ยกเลิกใบจอง " + orderId(target.seq) + " และคืนสต็อกแล้ว"
                : "ใบจองนี้ถูกยกเลิกไปแล้ว",
            );
            ask(null);
            close();
            await refresh();
          }}
        />
      )}
      <h1>รายการจอง</h1>
      <small>เวลาไทย · {fmt(rows.length)} ใบจอง</small>
      <div className="tools">
        <div className="field">
          <Search />
          <input
            type="search"
            placeholder="ค้นหาเลขที่ใบจองหรือรหัสฝ่ายขาย"
            value={query}
            onChange={(e) => {
              find(e.target.value);
              close();
            }}
          />
        </div>
        <select
          aria-label="เรียงรายการ"
          value={latest ? "desc" : "asc"}
          onChange={(e) => sort(e.target.value === "desc")}
        >
          <option value="desc">ล่าสุดก่อน</option>
          <option value="asc">เก่าสุดก่อน</option>
        </select>
        <button className="outline" disabled={!rows.length} onClick={exportOrders}>
          <Download /> ส่งออก Excel
        </button>
      </div>
      {error && (
        <button className="warn" onClick={refresh}>
          {error} · โหลดใหม่
        </button>
      )}
      {note && <p role="status">{note}</p>}
      <div className={current && !mobile ? "split" : ""}>
        <div className="receipts">
          <div className="receipt labels">
            {["เลขที่", "วันและเวลา", "ฝ่ายขาย", "รายการ", "หีบ", "มูลค่า (บาท)"].map(
              (t) => (
                <span key={t}>{t}</span>
              ),
            )}
          </div>
          {!rows.length && (
            <p>{orders.length ? "ไม่พบใบจองที่ค้นหา" : "ยังไม่มีรายการจอง"}</p>
          )}
          {rows.map((o) => (
            <button
              key={o.seq}
              className="receipt"
              aria-pressed={o.seq === id}
              onClick={() => {
                message("");
                select(o.seq);
              }}
            >
              <b>{orderId(o.seq)}</b>
              <span>
                {thaiClock(o.placed)}
                <small>{thaiDate(o.placed)}</small>
              </span>
              <b>
                <em>ฝ่ายขาย </em>
                {o.sales}
              </b>
              <span>
                {Object.keys(o.items).length}
                <em> รายการ</em>
              </span>
              <span>
                {fmt(count(o))}
                <em> หีบ</em>
              </span>
              <b>
                <em>฿</em>
                {fmt(total(products, o.items))}
              </b>
              <ChevronRight />
            </button>
          ))}
        </div>
        {current &&
          (mobile ? (
            <Modal
              className="order-detail"
              title={"ใบจอง " + orderId(id)}
              close={close}
            >
              {details}
            </Modal>
          ) : (
            <aside ref={panel} className="order-detail">
              <div className="row">
                <h2>ใบจอง {orderId(id)}</h2>
                <button aria-label="ปิดรายละเอียด" onClick={close}>
                  <X />
                </button>
              </div>
              {details}
            </aside>
          ))}
      </div>
    </div>
  );
}

function CancelDialog({ order, amount, count, close, done }) {
  const [saving, wait] = state(false),
    [problem, alertUser] = state("");
  const field = useRef();
  async function submit(e) {
    e.preventDefault();
    if (saving || !field.current.value) return;
    wait(true);
    alertUser("");
    const password = field.current.value;
    field.current.value = "";
    try {
      const result = await cancelOrder(order.seq, password);
      if (result === "ok" || result === "missing") {
        await done(result);
        return;
      }
      alertUser(
        result === "locked"
          ? "พักการลบชั่วคราว กรุณาลองใหม่ใน 5 นาที"
          : "รหัสผู้ดูแลไม่ถูกต้อง",
      );
    } catch {
      alertUser("ยังตรวจสอบผลไม่ได้ กรุณาปิดแล้วตรวจรายการก่อนลองใหม่");
    } finally {
      wait(false);
    }
  }
  return (
    <Modal
      title={"ลบใบจอง " + orderId(order.seq) + "?"}
      close={() => {
        if (!saving) close();
      }}
    >
      <p>
        <b>ฝ่ายขาย {order.sales}</b> · {time(order.placed)} น.
      </p>
      <h3 className="row">
        รวม {fmt(count)} หีบ <strong>{baht(amount)}</strong>
      </h3>
      <p>
        ยกเลิกทั้งใบและคืนสต็อกทุกสินค้า ยอดนี้จะถูกนำออกจากหน้าสรุป
        ระบบเก็บประวัติการยกเลิกไว้ในฐานข้อมูล
      </p>
      <form className="cancel-form" onSubmit={submit} autoComplete="off">
        <label htmlFor="admin-pass">รหัสผู้ดูแล</label>
        <input
          id="admin-pass"
          className="field"
          type="password"
          ref={field}
          required
          disabled={saving}
          autoComplete="off"
          maxLength={72}
        />
        {problem && <p role="alert">{problem}</p>}
        <div className="row">
          <button type="button" disabled={saving} onClick={close}>
            ย้อนกลับ
          </button>
          <button type="submit" className="confirm-delete" disabled={saving}>
            {saving ? "กำลังตรวจสอบ…" : "ยืนยันการลบ"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ManagerLogin({ close, success }) {
  const [password, setPassword] = state(""),
    [busy, wait] = state(false),
    [message, notify] = state("");
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );
  async function submit(e) {
    e.preventDefault();
    if (busy || !password) return;
    wait(true);
    notify("");
    try {
      const result = await managerLogin(password);
      if (!alive.current) {
        if (result?.token) managerLogout(result.token);
        return;
      }
      if (result.status === "ok") success(result);
      else
        notify(
          result.status === "locked" ? "พักการเข้าสู่ระบบ 5 นาที" : "รหัสผู้ดูแลไม่ถูกต้อง",
        );
    } catch {
      if (alive.current) notify("เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่");
    } finally {
      if (alive.current) wait(false);
    }
  }
  return (
    <Modal title="เข้าสู่หน้าจัดการสินค้า" close={close}>
      <form className="cancel-form" onSubmit={submit}>
        <label>
          รหัสผู้ดูแล
          <input
            type="password"
            autoFocus
            placeholder="กรอกรหัสผู้ดูแล"
              autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            disabled={busy}
          />
        </label>
        {message && <p role="alert">{message}</p>}
        <div className="row">
          <button type="button" onClick={close}>
            ปิด
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "กำลังตรวจสอบ…" : "เข้าสู่ระบบ"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
function StockEditor({ original, product, token, close, expired, refresh, saved }) {
  const [value, edit] = state(String(original.stock));
  const [saving, wait] = state(false);
  const [error, report] = state("");
  const stock = Number(value);
  const changed = product.stock !== original.stock;
  const warning = changed
    ? "สต็อกมีการเปลี่ยนแปลง กรุณาปิดแล้วเปิดแก้ไขใหม่"
    : !/^[0-9]+$/.test(value) || stock > 2147483647
      ? "กรอกจำนวนเต็มตั้งแต่ 0 ถึง 2,147,483,647 หีบ"
      : stock < product.booked ? "สต็อกทั้งหมดต้องไม่น้อยกว่ายอดจอง" : "";
  const disabled = saving || !!warning || stock === original.stock;
  async function submit(e) {
    e.preventDefault();
    if (disabled) return;
    wait(true);
    report("");
    try {
      const result = await setProductStock(product.id, original.stock, stock, token);
      if (result === "expired") return expired();
      if (result === "ok") saved(stock);
      else report("บันทึกไม่ได้ กรุณาตรวจสอบสต็อกและยอดจองล่าสุด");
    } catch {
      report("ตรวจสอบผลไม่ได้ กรุณาตรวจยอดล่าสุดก่อนลองใหม่");
    } finally {
      await refresh();
      wait(false);
    }
  }
  return (
    <Modal title="แก้สต็อกทั้งหมด" close={() => !saving && close()}>
      <form className="cancel-form" onSubmit={submit}>
        <p><strong>{product.name}</strong><small>{product.id} · {product.pack}</small></p>
        <p>ทั้งหมด {fmt(product.stock)} หีบ · จองแล้ว {fmt(product.booked)} หีบ</p>
        <label>สต็อกทั้งหมดใหม่ (หีบ)
          <input className="stock-input" type="text" inputMode="numeric" autoFocus
            onFocus={(e) => e.target.select()} disabled={saving || changed}
            value={value} onChange={(e) => { edit(e.target.value); report(""); }} />
        </label>
        <p aria-live="polite" className={warning ? "warn" : "approved"}>
          {warning || "คงเหลือหลังบันทึก " + fmt(stock - product.booked) + " หีบ"}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <button type="button" disabled={saving} onClick={close}>ยกเลิก</button>
          <button className="primary" disabled={disabled}>{saving ? "กำลังบันทึก…" : "บันทึกสต็อก"}</button>
        </div>
      </form>
    </Modal>
  );
}
function ProductManager({ products, refresh, token, expired, logout }) {
  const [target, choose] = state(null),
    [busy, wait] = state(false),
    [message, notify] = state("");
  async function toggle(p) {
    if (busy) return;
    wait(true);
    notify("");
    try {
      const result = await setProductActive(p.id, p.active === false, token);
      if (result === "expired") {
        expired();
        return;
      }
      if (result === "ok") {
        await refresh();
        notify("อัปเดตสถานะสินค้าแล้ว");
      } else notify("เปลี่ยนสถานะไม่สำเร็จ");
    } catch {
      notify("ตรวจสอบผลไม่ได้ กรุณาโหลดสถานะใหม่");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="manage-products">
      <div className="row">
        <h1>จัดการสถานะสินค้า</h1>
        <button onClick={logout}>ออกจากระบบ</button>
      </div>
      <small>แก้สต็อกทั้งหมดและเปิดหรือปิดรับจองรายสินค้า</small>
      {target && <StockEditor original={target} product={products.find(p => p.id === target.id) || target}
        token={token} expired={expired} refresh={refresh} close={() => choose(null)}
        saved={(stock) => {
          notify(target.name + " · บันทึกสต็อกทั้งหมด " + fmt(stock) + " หีบแล้ว");
          choose(null);
        }} />}
      {message && <p role="status">{message}</p>}
      <div className="receipts">
        {products.map((p) => (
          <div className="manage-row" key={p.id}>
            {picture(p)}
            <div>
              <strong>{p.name}</strong>
              <small>
                {p.id} · {p.pack}
              </small>
              <small>
                ทั้งหมด {fmt(p.stock)} · จองแล้ว {fmt(p.booked)} · คงเหลือ {fmt(p.stock - p.booked)} หีบ
              </small>
            </div>
            <span
              className={p.active === false ? "inactive-badge" : "approved"}
            >
              {p.active === false ? "Inactive" : "Active"}
            </span>
            <button className="outline" disabled={busy} aria-label={"แก้สต็อกทั้งหมด " + p.name}
              onClick={() => { notify(""); choose(p); }}>แก้สต็อกทั้งหมด</button>
            <button
              className="outline"
              role="switch"
              aria-checked={p.active !== false}
              aria-label={"รับจอง " + p.name}
              disabled={busy}
              onClick={() => toggle(p)}
            >
              {p.active === false ? "เปิดรับจอง" : "ปิดรับจอง"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
