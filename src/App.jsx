import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import {
  ShoppingBasket, Package, Users, ClipboardList, Wallet, LogOut,
  Plus, Trash2, Pencil, ImagePlus, RefreshCw, MapPin, Phone,
  CheckCircle2, Clock, Truck, X, Menu
} from "lucide-react";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey) : null;

const money = (n) => new Intl.NumberFormat("tr-TR", {
  style: "currency", currency: "TRY", maximumFractionDigits: 2
}).format(Number(n || 0));

const statusText = {
  pending: "Onay bekliyor", approved: "Onaylandı", preparing: "Hazırlanıyor",
  on_the_way: "Yola çıktı", delivered: "Teslim edildi", cancelled: "İptal edildi"
};

export default function App() {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authMode, setAuthMode] = useState("login");
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [cart, setCart] = useState([]);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(null);
  const [mobileNav, setMobileNav] = useState(false);

  const isAdmin = profile?.role === "admin";
  const balance = useMemo(() => transactions.reduce((sum, t) =>
    sum + (t.transaction_type === "charge" ? Number(t.amount) : -Number(t.amount)), 0), [transactions]);
  const cartTotal = cart.reduce((sum, item) => sum + item.quantity * Number(item.price), 0);

  useEffect(() => {
    if (!supabase) { setLoading(false); return; }
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      if (data.session) loadProfile(data.session.user.id);
      else setLoading(false);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
  setSession(next);
  if (!next) {
    setProfile(null);
    setLoading(false);
  } else {
    setTimeout(() => loadProfile(next.user.id), 0);
  }
});
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (profile) refreshAll();
  }, [profile?.id, profile?.role]);


    async function loadProfile(id) {
  setLoading(true);
  setNotice("");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();
console.log("PROFİL HATASI:", error);
console.log("PROFİL VERİSİ:", data);
console.log("GİRİŞ ID:", id);
  console.log("PROFİL SONUCU:", { data, error, id });

  if (error) {
    setProfile(null);
    setNotice("Profil yüklenemedi: " + error.message);
  } else {
    setProfile(data);
  }

  setLoading(false);
}
 async function loadProfile(id) {
  setLoading(true);
  setNotice("");

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", id)
    .single();

  console.log("PROFİL SONUCU:", { data, error, id });

  if (error) {
    setProfile(null);
    setNotice("Profil yüklenemedi: " + error.message);
  } else {
    setProfile(data);
  }

  setLoading(false);
}

async function refreshAll() {
  }

  async function refreshAll() {
    if (!session?.user?.id && !profile?.id) return;
    const [p, c, o, tx] = await Promise.all([
      supabase.from("products").select("*, categories(name)").order("created_at", { ascending: false }),
      supabase.from("categories").select("*").order("name"),
      supabase.from("orders").select("*, order_items(*)").order("created_at", { ascending: false }),
      supabase.from("customer_transactions").select("*").order("created_at", { ascending: false })
    ]);
    if (p.error) setNotice(p.error.message);
    setProducts(p.data || []);
    setCategories(c.data || []);
    setOrders(o.data || []);
    setTransactions(tx.data || []);
    if (profile?.role === "admin") {
      const { data: people } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
      setCustomers(people || []);
    }
  }

  async function signIn(e) {
    e.preventDefault(); setBusy(true); setNotice("");
    const form = new FormData(e.currentTarget);
    const { error } = await supabase.auth.signInWithPassword({
      email: form.get("email"), password: form.get("password")
    });
    setBusy(false);
    if (error) setNotice(error.message);
    else {
      const { data } = await supabase.auth.getSession();
      setSession(data.session);
      await loadProfile(data.session.user.id);
    }
  }

  async function signUp(e) {
    e.preventDefault(); setBusy(true); setNotice("");
    const form = new FormData(e.currentTarget);
    const { data, error } = await supabase.auth.signUp({
      email: form.get("email"), password: form.get("password"),
      options: { data: {
        full_name: form.get("name"),
        phone: form.get("phone"),
        address: form.get("address")
      } }
    });
    if (!error && data.user) {
      await supabase.from("profiles").update({
        full_name: form.get("name"), phone: form.get("phone"), address: form.get("address")
      }).eq("id", data.user.id);
      setNotice("Kayıt tamamlandı. E-posta doğrulaması istenirse gelen kutunu kontrol et.");
    } else if (error) setNotice(error.message);
    setBusy(false);
  }

  async function signOut() { await supabase.auth.signOut(); setCart([]); setProfile(null); }

  async function saveProduct(e) {
    e.preventDefault(); setBusy(true);
    const f = new FormData(e.currentTarget);
    const id = f.get("id");
    let image_url = editing?.image_url || null;
    const image = f.get("image");
    if (image && image.size > 0) {
      const ext = image.name.split(".").pop();
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("products").upload(path, image, { upsert: false });
      if (uploadError) { setNotice(uploadError.message); setBusy(false); return; }
      image_url = supabase.storage.from("products").getPublicUrl(path).data.publicUrl;
    }
    const payload = {
      name: f.get("name"), category_id: f.get("category_id") || null,
      description: f.get("description"), price: Number(f.get("price")),
      sale_unit: f.get("sale_unit"), stock_quantity: Number(f.get("stock_quantity")),
      image_url, is_active: true
    };
    const result = id
      ? await supabase.from("products").update(payload).eq("id", id)
      : await supabase.from("products").insert(payload);
    setBusy(false);
    if (result.error) setNotice(result.error.message);
    else { setNotice("Ürün kaydedildi."); setEditing(null); refreshAll(); }
  }

  async function deleteProduct(id) {
    if (!confirm("Bu ürünü silmek istediğine emin misin?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    setNotice(error ? error.message : "Ürün silindi."); refreshAll();
  }

  async function addCategory(e) {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get("name");
    const { error } = await supabase.from("categories").insert({ name });
    setNotice(error ? error.message : "Kategori eklendi."); e.currentTarget.reset(); refreshAll();
  }

  function addToCart(product) {
    const current = cart.find(x => x.id === product.id);
    const nextQty = (current?.quantity || 0) + (product.sale_unit === "adet" ? 1 : 0.5);
    if (nextQty > Number(product.stock_quantity)) { setNotice("Stokta yeterli ürün yok."); return; }
    setCart(current
      ? cart.map(x => x.id === product.id ? { ...x, quantity: nextQty } : x)
      : [...cart, { id: product.id, name: product.name, price: product.price, unit: product.sale_unit, quantity: product.sale_unit === "adet" ? 1 : 0.5 }]);
  }

  async function placeOrder(e) {
    e.preventDefault(); if (!cart.length) return;
    setBusy(true); setNotice("");
    const f = new FormData(e.currentTarget);
    const { error } = await supabase.rpc("place_customer_order", {
      p_items: cart.map(x => ({ product_id: x.id, quantity: x.quantity })),
      p_delivery_address: f.get("address"),
      p_payment_method: f.get("payment_method"),
      p_notes: f.get("notes") || null
    });
    setBusy(false);
    if (error) setNotice(error.message);
    else { setNotice("Siparişin alındı!"); setCart([]); setTab("orders"); refreshAll(); }
  }

  async function updateOrder(orderId, status) {
    const { error } = await supabase.from("orders").update({ status }).eq("id", orderId);
    setNotice(error ? error.message : "Sipariş durumu güncellendi."); refreshAll();
  }

  async function recordPayment(customerId) {
    const raw = prompt("Alınan ödeme tutarı (TL):");
    const amount = Number(String(raw || "").replace(",", "."));
    if (!amount || amount <= 0) return;
    const { error } = await supabase.from("customer_transactions").insert({
      customer_id: customerId, transaction_type: "payment", amount, description: "Yönetici tarafından ödeme kaydı"
    });
    setNotice(error ? error.message : "Ödeme kaydedildi."); refreshAll();
  }

  if (!supabase) return <SetupMessage />;
  if (loading) return <div className="loading">ANTEP TELDOLAP hazırlanıyor…</div>;
  if (!session || !profile) return <AuthScreen authMode={authMode} setAuthMode={setAuthMode} signIn={signIn} signUp={signUp} busy={busy} notice={notice} profileMissing={!!session && !profile} />;

  const nav = isAdmin
    ? [{ id: "products", label: "Ürünler", icon: ShoppingBasket }, { id: "orders", label: "Siparişler", icon: ClipboardList }, { id: "customers", label: "Müşteriler", icon: Users }, { id: "categories", label: "Kategoriler", icon: Package }]
    : [{ id: "products", label: "Ürünler", icon: ShoppingBasket }, { id: "orders", label: "Siparişlerim", icon: ClipboardList }, { id: "balance", label: "Ödenecek Tutar", icon: Wallet }];

  return <div className="app-shell">
    <header className="topbar">
      <button className="icon-button mobile-menu" onClick={() => setMobileNav(!mobileNav)}><Menu /></button>
      <div className="brand-mark">AT</div>
      <div className="brand"><strong>ANTEP TELDOLAP</strong><small>{isAdmin ? "Yönetici paneli" : "Müşteri hesabı"}</small></div>
      <div className="top-actions"><span className="user-email">{session.user.email}</span><button className="outline-button" onClick={signOut}><LogOut size={16}/> Çıkış</button></div>
    </header>
    <div className="layout">
      <aside className={`sidebar ${mobileNav ? "show" : ""}`}>
        <div className="side-label">MENÜ</div>
        {nav.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? "active" : ""}`} onClick={() => { setTab(item.id); setMobileNav(false); }}>
          <item.icon size={18}/>{item.label}
        </button>)}
        {!isAdmin && <div className="side-balance"><span>Ödenecek Tutar</span><strong>{money(balance)}</strong></div>}
      </aside>
      <main className="main-content">
        {notice && <div className="notice"><span>{notice}</span><button onClick={() => setNotice("")}><X size={16}/></button></div>}
        {tab === "products" && <section>
          <div className="page-heading"><div><p className="eyebrow">ÜRÜN KATALOĞU</p><h1>{isAdmin ? "Ürün yönetimi" : "Ürünlerimiz"}</h1><p className="muted">{isAdmin ? "Ürünlerini, fiyatlarını ve stoklarını buradan yönet." : "Sipariş vermek istediğin ürünleri seç."}</p></div>
            {isAdmin && <button className="primary-button" onClick={() => setEditing({})}><Plus size={17}/> Yeni ürün</button>}
          </div>
          {isAdmin && editing && <div className="panel editor"><div className="panel-title"><h2>{editing.id ? "Ürünü düzenle" : "Yeni ürün ekle"}</h2><button className="icon-button" onClick={() => setEditing(null)}><X/></button></div>
            <form onSubmit={saveProduct} className="form-grid">
              <input type="hidden" name="id" value={editing.id || ""}/>
              <label>Ürün adı<input name="name" required defaultValue={editing.name || ""} placeholder="Örn. Antep peyniri"/></label>
              <label>Kategori<select name="category_id" defaultValue={editing.category_id || ""}><option value="">Kategori seç</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
              <label>Fiyat (TL)<input name="price" type="number" min="0" step="0.01" required defaultValue={editing.price || ""}/></label>
              <label>Satış birimi<select name="sale_unit" defaultValue={editing.sale_unit || "kg"}><option value="kg">Kilogram</option><option value="adet">Adet</option></select></label>
              <label>Stok miktarı<input name="stock_quantity" type="number" min="0" step="0.001" required defaultValue={editing.stock_quantity ?? 0}/></label>
              <label className="full">Açıklama<textarea name="description" defaultValue={editing.description || ""}/></label>
              <label className="full upload-label"><ImagePlus size={18}/> Ürün fotoğrafı<input name="image" type="file" accept="image/*"/></label>
              <div className="full"><button className="primary-button" disabled={busy}>{busy ? "Kaydediliyor…" : "Ürünü kaydet"}</button></div>
            </form>
          </div>}
          <div className="product-grid">
            {products.filter(p => isAdmin || p.is_active).map(p => <article className="product-card" key={p.id}>
              <div className="product-photo">{p.image_url ? <img src={p.image_url} alt={p.name}/> : <div className="no-photo"><Package size={32}/><span>Fotoğraf eklenmedi</span></div>}
                {isAdmin && <span className="stock-tag">Stok: {p.stock_quantity} {p.sale_unit}</span>}
              </div>
              <div className="product-info"><span className="category-label">{p.categories?.name || "Ürün"}</span><h3>{p.name}</h3><p className="price">{money(p.price)} <small>/ {p.sale_unit}</small></p>
                {p.description && <p className="product-desc">{p.description}</p>}
                {isAdmin ? <div className="card-actions"><button className="small-button" onClick={() => setEditing(p)}><Pencil size={15}/> Düzenle</button><button className="small-button danger" onClick={() => deleteProduct(p.id)}><Trash2 size={15}/> Sil</button></div>
                : <button className="primary-button add-cart" disabled={Number(p.stock_quantity) <= 0} onClick={() => addToCart(p)}><Plus size={16}/> Sepete ekle</button>}
              </div>
            </article>)}
            {!products.length && <div className="empty">Henüz ürün eklenmemiş.</div>}
          </div>
          {!isAdmin && cart.length > 0 && <div className="cart-panel panel"><div><strong>Sepetim · {cart.length} ürün</strong><span>{money(cartTotal)}</span></div>
            {cart.map(x => <div className="cart-line" key={x.id}><span>{x.name} ({x.quantity} {x.unit})</span><strong>{money(x.quantity * x.price)}</strong><button onClick={() => setCart(cart.filter(i => i.id !== x.id))}><Trash2 size={15}/></button></div>)}
            <form onSubmit={placeOrder} className="checkout-form">
              <label>Teslimat adresi<input name="address" required defaultValue={profile.address || ""}/></label>
              <label>Ödeme yöntemi<select name="payment_method"><option value="cash">Nakit</option><option value="card">Kart</option><option value="veresiye">Veresiye</option></select></label>
              <label>Not (isteğe bağlı)<input name="notes" placeholder="Sipariş notu"/></label>
              <button className="primary-button" disabled={busy}>{busy ? "Gönderiliyor…" : "Siparişi ver"}</button>
            </form>
          </div>}
        </section>}
        {tab === "orders" && <section><div className="page-heading"><div><p className="eyebrow">SİPARİŞLER</p><h1>{isAdmin ? "Gelen siparişler" : "Siparişlerim"}</h1></div><button className="outline-button" onClick={refreshAll}><RefreshCw size={16}/> Yenile</button></div>
          <div className="order-list">{orders.map(o => <article className="panel order-card" key={o.id}><div className="order-head"><div><span className="order-date">{new Date(o.created_at).toLocaleString("tr-TR")}</span><h3>Sipariş #{o.id.slice(0,8)}</h3></div><span className={`status status-${o.status}`}>{statusText[o.status]}</span></div>
            {isAdmin && <p className="muted"><MapPin size={14}/> {o.delivery_address}</p>}
            <div className="order-items">{(o.order_items || []).map(i => <div key={i.id}><span>{i.product_name} · {i.quantity} {i.unit}</span><strong>{money(i.subtotal)}</strong></div>)}</div>
            <div className="order-foot"><span>Ödeme: {o.payment_method === "cash" ? "Nakit" : o.payment_method === "card" ? "Kart" : "Veresiye"}</span><strong>{money(o.total_amount)}</strong></div>
            {isAdmin && <div className="admin-order-actions"><label>Sipariş durumu<select value={o.status} onChange={e => updateOrder(o.id, e.target.value)}>{Object.entries(statusText).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></label></div>}
          </article>)}{!orders.length && <div className="empty">Henüz sipariş yok.</div>}</div>
        </section>}
        {tab === "balance" && !isAdmin && <section><div className="page-heading"><div><p className="eyebrow">HESABIM</p><h1>Ödenecek Tutar</h1></div></div><div className="balance-card"><span>Güncel ödenecek tutar</span><strong>{money(balance)}</strong><small>Veresiye siparişler ve kaydedilen ödemeler burada gösterilir.</small></div>
          <div className="panel"><h2>Hesap hareketleri</h2>{transactions.map(t => <div className="transaction-row" key={t.id}><div><strong>{t.transaction_type === "charge" ? "Sipariş / Borç kaydı" : "Ödeme"}</strong><small>{new Date(t.created_at).toLocaleString("tr-TR")} · {t.description || ""}</small></div><b className={t.transaction_type === "payment" ? "positive" : "negative"}>{t.transaction_type === "payment" ? "-" : "+"}{money(t.amount)}</b></div>)}{!transactions.length && <p className="muted">Henüz hesap hareketi yok.</p>}</div>
        </section>}
        {tab === "customers" && isAdmin && <section><div className="page-heading"><div><p className="eyebrow">MÜŞTERİLER</p><h1>Müşteri hesapları</h1></div><button className="outline-button" onClick={refreshAll}><RefreshCw size={16}/> Yenile</button></div>
          <div className="panel customer-list">{customers.map(c => {
            const total = transactions.filter(t => t.customer_id === c.id).reduce((s,t) => s + (t.transaction_type === "charge" ? Number(t.amount) : -Number(t.amount)), 0);
            return <div className="customer-row" key={c.id}><div className="customer-avatar">{(c.full_name || c.id).slice(0,1).toUpperCase()}</div><div className="customer-data"><strong>{c.full_name || "İsimsiz müşteri"}</strong><small>{c.phone || c.id} {c.address ? "· " + c.address : ""}</small></div><div className="customer-balance"><small>Ödenecek tutar</small><strong>{money(total)}</strong></div><button className="small-button" onClick={() => recordPayment(c.id)}>Ödeme al</button></div>;
          })}</div>
        </section>}
        {tab === "categories" && isAdmin && <section><div className="page-heading"><div><p className="eyebrow">KATALOG</p><h1>Kategoriler</h1></div></div>
          <form className="panel category-form" onSubmit={addCategory}><label>Yeni kategori adı<input name="name" required placeholder="Kategori adı"/></label><button className="primary-button"><Plus size={16}/> Kategori ekle</button></form>
          <div className="category-chips">{categories.map(c => <span key={c.id}>{c.name}</span>)}</div>
        </section>}
      </main>
    </div>
    <footer>© {new Date().getFullYear()} ANTEP TELDOLAP · Güvenli müşteri ve sipariş yönetimi</footer>
  </div>;
}

function AuthScreen({ authMode, setAuthMode, signIn, signUp, busy, notice, profileMissing }) {
  return <div className="auth-page"><div className="auth-card"><div className="brand-mark large">AT</div><p className="eyebrow">GAZİANTEP'İN LEZZETLERİ</p><h1>ANTEP TELDOLAP</h1><p className="muted">Ürünlerimize göz at, siparişini kolayca oluştur.</p>
    {profileMissing ? <div className="notice">Hesabının profili henüz bulunamadı. Yöneticiyle iletişime geç.</div> : <>
      <div className="auth-tabs"><button className={authMode === "login" ? "selected" : ""} onClick={() => setAuthMode("login")}>Giriş yap</button><button className={authMode === "signup" ? "selected" : ""} onClick={() => setAuthMode("signup")}>Müşteri kaydı</button></div>
      <form onSubmit={authMode === "login" ? signIn : signUp} className="auth-form">
        {authMode === "signup" && <><label>Ad soyad<input name="name" required/></label><label>Telefon<input name="phone" required/></label><label>Adres<textarea name="address" required/></label></>}
        <label>E-posta<input name="email" type="email" required autoComplete="email"/></label>
        <label>Şifre<input name="password" type="password" minLength="8" required autoComplete={authMode === "login" ? "current-password" : "new-password"}/></label>
        <button className="primary-button full-width" disabled={busy}>{busy ? "Lütfen bekle…" : authMode === "login" ? "Giriş yap" : "Hesap oluştur"}</button>
      </form>
    </>}
    {notice && <div className="notice">{notice}</div>}
    <small className="auth-foot">Hesap ve sipariş bilgilerin güvenli şekilde saklanır.</small>
  </div></div>;
}

function SetupMessage() {
  return <div className="auth-page"><div className="auth-card"><div className="brand-mark large">AT</div><h1>ANTEP TELDOLAP</h1><p>Uygulama bağlantısı henüz yapılandırılmadı.</p><p><b>Vercel → Settings → Environment Variables</b> bölümüne <code>VITE_SUPABASE_URL</code> ve <code>VITE_SUPABASE_ANON_KEY</code> değerlerini ekle.</p><p>Ardından yeniden dağıtım yap.</p></div></div>;
}
