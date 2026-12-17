import { createClient } from "@supabase/supabase-js";
const db = createClient(
  "https://ckvilwzrrwwrmkeovoub.supabase.co",
  "sb_publishable_ZsmBjfIiJRKHKgTeytY08A_nkQLyVv9",
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  },
);
export const invite =
  typeof __FILE_INVITE__ === "string"
    ? __FILE_INVITE__
    : location.hash.slice(1);
export async function rpc(code, order) {
  const { data, error } = await db
    .rpc(
      order
        ? order.order_note !== undefined
          ? "pyp_book_notes"
          : "pyp_book"
        : "pyp_list",
      {
        invite,
        sales_code: code,
        ...order,
      },
    )
    .abortSignal(AbortSignal.timeout(16000));
  if (error) throw Error(error.message);
  if (!data) throw Error("link");
  return data;
}
export function watch(refresh) {
  const ch = db
    .channel("pyp")
    .on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "pyp_signal" },
      refresh,
    )
    .subscribe();
  const timer = setInterval(() => {
    if (!document.hidden) refresh();
  }, 30000);
  window.addEventListener("focus", refresh);
  return () => {
    db.removeChannel(ch);
    clearInterval(timer);
    window.removeEventListener("focus", refresh);
  };
}
export async function cancelOrder(seq, password) {
  const { data, error } = await db
    .rpc("pyp_cancel", { invite, order_no: seq, admin_password: password })
    .abortSignal(AbortSignal.timeout(20000));
  if (error) throw Error("cancel-failed");
  return data;
}

export async function setProductActive(id,enabled,password) {
 const {data,error}=await db.rpc("pyp_set_active",{invite,product_id:id,enabled,admin_password:password}).abortSignal(AbortSignal.timeout(20000))
 if(error)throw Error("connection")
 return data
}
