import { useState, useEffect } from "react";
import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, collection, onSnapshot, addDoc, serverTimestamp } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAda083Fe_Mn2SKu8E1JXBmYy_8Lynd1zw",
  authDomain: "wamadhat-b771c.firebaseapp.com",
  projectId: "wamadhat-b771c",
  storageBucket: "wamadhat-b771c.firebasestorage.app",
  messagingSenderId: "18645929688",
  appId: "1:18645929688:web:980a38029d1e05511091ad"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
const DAYS_AR = ["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];

function getFlashMondays(year, month) {
  const mondays = [];
  const d = new Date(year, month, 1);
  while (d.getMonth() === month) {
    if (d.getDay() === 1) mondays.push(new Date(d));
    d.setDate(d.getDate() + 1);
  }
  return [mondays[0], mondays[2]].filter(Boolean);
}

function getSunday(monday) {
  const d = new Date(monday);
  d.setDate(d.getDate() - 1);
  return d;
}

function formatDate(d) {
  if (!d) return "";
  return `${d.getDate()} ${MONTHS_AR[d.getMonth()]} ${d.getFullYear()}`;
}

function isSameDay(a, b) {
  return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isToday(d) { return isSameDay(d, new Date()); }
function getFlashKey(date) { return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`; }

const statusColor = { draft: "#f59e0b", ready: "#3b82f6", sent: "#10b981" };
const statusLabel = { draft: "مسودة", ready: "جاهزة", sent: "تم الإرسال" };

export default function App() {
  const today = new Date();
  const [currentMonth, setCurrentMonth] = useState(today.getMonth());
  const [currentYear, setCurrentYear] = useState(today.getFullYear());
  const [flashes, setFlashes] = useState({});
  const [comments, setComments] = useState({});
  const [view, setView] = useState("calendar");
  const [editFlash, setEditFlash] = useState(null);
  const [form, setForm] = useState({ title: "", content: "", status: "draft" });
  const [commentInput, setCommentInput] = useState({});
  const [notification, setNotification] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dbError, setDbError] = useState(false);

  const flashDays = getFlashMondays(currentYear, currentMonth);
  const reminderDays = flashDays.map(getSunday);

  useEffect(() => {
    try {
      const unsub = onSnapshot(collection(db, "flashes"), (snapshot) => {
        const data = {};
        snapshot.forEach(d => { data[d.id] = d.data(); });
        setFlashes(data);
      }, () => setDbError(true));
      return () => unsub();
    } catch(e) { setDbError(true); }
  }, []);

  useEffect(() => {
    try {
      const unsub = onSnapshot(collection(db, "comments"), (snapshot) => {
        const data = {};
        snapshot.forEach(d => {
          const c = d.data();
          if (!data[c.flashKey]) data[c.flashKey] = [];
          data[c.flashKey].push({ id: d.id, ...c });
        });
        Object.keys(data).forEach(k => data[k].sort((a,b) => (a.time?.seconds||0)-(b.time?.seconds||0)));
        setComments(data);
      }, () => {});
      return () => unsub();
    } catch(e) {}
  }, []);

  useEffect(() => {
    const todayFlash = flashDays.filter(d => isToday(d));
    const todayReminder = reminderDays.filter(d => isToday(d));
    if (todayFlash.length > 0) setNotification({ type: "flash", msg: "📢 اليوم يوم إرسال الومضة! لا تنسَ التعميم." });
    else if (todayReminder.length > 0) setNotification({ type: "reminder", msg: "🔔 تذكير: غداً يوم ومضة، راجع المحتوى اليوم." });
  }, [currentMonth, currentYear]);

  async function saveFlash(date) {
    const key = getFlashKey(date);
    setSaving(true);
    try {
      await setDoc(doc(db, "flashes", key), { ...form, date: date.toISOString(), updatedAt: serverTimestamp() });
      setEditFlash(null);
      setForm({ title: "", content: "", status: "draft" });
    } catch(e) { alert("خطأ في الحفظ — تأكد من إعداد Firestore"); }
    setSaving(false);
  }

  async function addComment(key) {
    if (!commentInput[key]?.trim()) return;
    try {
      await addDoc(collection(db, "comments"), { flashKey: key, text: commentInput[key], author: "المدير", time: serverTimestamp() });
      setCommentInput(p => ({ ...p, [key]: "" }));
    } catch(e) { alert("خطأ في إضافة التعليق"); }
  }

  function openEdit(date) {
    const key = getFlashKey(date);
    const existing = flashes[key];
    setEditFlash(key);
    setForm(existing ? { title: existing.title||"", content: existing.content||"", status: existing.status||"draft" } : { title: "", content: "", status: "draft" });
    setView("manage");
  }

  const firstDay = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const calDays = [];
  for (let i = 0; i < firstDay; i++) calDays.push(null);
  for (let i = 1; i <= daysInMonth; i++) calDays.push(new Date(currentYear, currentMonth, i));

  const S = {
    wrap: { fontFamily: "'Segoe UI', Tahoma, sans-serif", direction: "rtl", minHeight: "100vh", background: "linear-gradient(135deg,#0f172a 0%,#1e293b 100%)", color: "#f1f5f9" },
    header: { background: "rgba(255,255,255,0.04)", borderBottom: "1px solid rgba(255,255,255,0.08)", padding: "20px 28px", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 },
    body: { padding: "28px", maxWidth: 900, margin: "0 auto" },
    card: { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 14, padding: 20, marginBottom: 16 },
    input: { padding: "10px 14px", borderRadius: 8, border: "1px solid rgba(56,189,248,0.3)", background: "rgba(255,255,255,0.05)", color: "#f1f5f9", fontSize: 14, outline: "none", width: "100%", boxSizing: "border-box" },
    btn: (active) => ({ padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600, background: active ? "linear-gradient(135deg,#38bdf8,#818cf8)" : "rgba(255,255,255,0.07)", color: active ? "#0f172a" : "#94a3b8" }),
    saveBtn: { width: "100%", padding: 10, borderRadius: 8, border: "none", background: "linear-gradient(135deg,#38bdf8,#818cf8)", color: "#0f172a", fontWeight: 700, cursor: "pointer", fontSize: 14 },
  };

  return (
    <div style={S.wrap}>
      {/* DB Error */}
      {dbError && (
        <div style={{ background: "#dc2626", padding: "10px 24px", fontSize: 13, fontWeight: 600, color: "white" }}>
          ⚠️ تعذر الاتصال بقاعدة البيانات — تأكد من تفعيل Firestore في Firebase Console
        </div>
      )}

      {/* Notification */}
      {notification && (
        <div style={{ background: notification.type === "flash" ? "linear-gradient(90deg,#10b981,#059669)" : "linear-gradient(90deg,#f59e0b,#d97706)", padding: "12px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 15, fontWeight: 600 }}>
          <span>{notification.msg}</span>
          <button onClick={() => setNotification(null)} style={{ background: "none", border: "none", color: "white", cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>
      )}

      {/* Header */}
      <div style={S.header}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 800, background: "linear-gradient(90deg,#38bdf8,#818cf8)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>⚡ جدول الومضات</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#94a3b8" }}>الاثنين الأول والثالث • يتزامن تلقائياً 🔄</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["calendar","manage","reminders"].map(v => (
            <button key={v} onClick={() => setView(v)} style={S.btn(view===v)}>
              {v==="calendar"?"📅 التقويم":v==="manage"?"✏️ إدارة الومضات":"🔔 التذكيرات"}
            </button>
          ))}
        </div>
      </div>

      <div style={S.body}>

        {/* ── CALENDAR ── */}
        {view === "calendar" && (
          <div>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
              <button onClick={()=>{ let m=currentMonth-1,y=currentYear; if(m<0){m=11;y--;} setCurrentMonth(m);setCurrentYear(y); }} style={{ background:"rgba(255,255,255,0.07)",border:"none",color:"#f1f5f9",borderRadius:8,padding:"8px 16px",cursor:"pointer",fontSize:18 }}>›</button>
              <h2 style={{ margin:0,fontSize:20,fontWeight:700 }}>{MONTHS_AR[currentMonth]} {currentYear}</h2>
              <button onClick={()=>{ let m=currentMonth+1,y=currentYear; if(m>11){m=0;y++;} setCurrentMonth(m);setCurrentYear(y); }} style={{ background:"rgba(255,255,255,0.07)",border:"none",color:"#f1f5f9",borderRadius:8,padding:"8px 16px",cursor:"pointer",fontSize:18 }}>‹</button>
            </div>

            <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:24 }}>
              {flashDays.map((fd,i)=>{
                const key=getFlashKey(fd), flash=flashes[key], sun=getSunday(fd);
                return (
                  <div key={i} style={{ background:"rgba(56,189,248,0.07)",border:"1px solid rgba(56,189,248,0.2)",borderRadius:12,padding:16 }}>
                    <div style={{ fontSize:12,color:"#38bdf8",fontWeight:700,marginBottom:6 }}>ومضة {i+1} — {formatDate(fd)}</div>
                    <div style={{ fontSize:13,color:"#94a3b8",marginBottom:8 }}>🔔 تذكير: {formatDate(sun)}</div>
                    {flash ? (
                      <div style={{ display:"flex",alignItems:"center",justifyContent:"space-between" }}>
                        <span style={{ fontWeight:600,color:"#e2e8f0",fontSize:14 }}>{flash.title||"بدون عنوان"}</span>
                        <span style={{ fontSize:11,padding:"3px 10px",borderRadius:20,background:statusColor[flash.status]+"30",color:statusColor[flash.status],fontWeight:700 }}>{statusLabel[flash.status]}</span>
                      </div>
                    ) : (
                      <button onClick={()=>openEdit(fd)} style={{ width:"100%",padding:8,borderRadius:8,border:"1px dashed rgba(56,189,248,0.4)",background:"none",color:"#38bdf8",cursor:"pointer",fontSize:13 }}>+ أضف الومضة</button>
                    )}
                  </div>
                );
              })}
            </div>

            <div style={{ background:"rgba(255,255,255,0.03)",borderRadius:16,padding:20,border:"1px solid rgba(255,255,255,0.07)" }}>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6,marginBottom:10 }}>
                {DAYS_AR.map(d=><div key={d} style={{ textAlign:"center",fontSize:12,color:"#64748b",fontWeight:700,padding:"4px 0" }}>{d}</div>)}
              </div>
              <div style={{ display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:6 }}>
                {calDays.map((d,i)=>{
                  const isFlash=d&&flashDays.some(fd=>isSameDay(fd,d));
                  const isReminder=d&&reminderDays.some(rd=>isSameDay(rd,d));
                  const isTod=d&&isToday(d);
                  const key=d?getFlashKey(d):null;
                  const flash=key?flashes[key]:null;
                  return (
                    <div key={i} onClick={()=>isFlash&&d&&openEdit(d)} style={{ minHeight:52,borderRadius:10,padding:"6px 4px",textAlign:"center",cursor:isFlash?"pointer":"default",background:isFlash?"rgba(56,189,248,0.12)":isReminder?"rgba(245,158,11,0.08)":isTod?"rgba(129,140,248,0.12)":"rgba(255,255,255,0.02)",border:isFlash?"1px solid rgba(56,189,248,0.35)":isReminder?"1px solid rgba(245,158,11,0.25)":isTod?"2px solid rgba(129,140,248,0.5)":"1px solid rgba(255,255,255,0.04)" }}>
                      {d&&<>
                        <div style={{ fontSize:14,fontWeight:isTod?800:500,color:isTod?"#818cf8":isFlash?"#38bdf8":isReminder?"#f59e0b":"#94a3b8" }}>{d.getDate()}</div>
                        {isFlash&&<div style={{ fontSize:9,marginTop:2 }}>⚡{flash?" ✓":""}</div>}
                        {isReminder&&<div style={{ fontSize:9,marginTop:2,color:"#f59e0b" }}>🔔</div>}
                      </>}
                    </div>
                  );
                })}
              </div>
              <div style={{ display:"flex",gap:16,marginTop:16,fontSize:12,color:"#64748b" }}>
                <span>⚡ <span style={{ color:"#38bdf8" }}>يوم الومضة</span></span>
                <span>🔔 <span style={{ color:"#f59e0b" }}>يوم التذكير</span></span>
                <span style={{ color:"#818cf8" }}>◼ اليوم</span>
              </div>
            </div>
          </div>
        )}

        {/* ── MANAGE ── */}
        {view === "manage" && (
          <div>
            <h2 style={{ fontSize:18,fontWeight:700,marginBottom:20 }}>✏️ إدارة الومضات</h2>
            {flashDays.map((fd,i)=>{
              const key=getFlashKey(fd), flash=flashes[key], isEditing=editFlash===key;
              return (
                <div key={i} style={{ ...S.card, border:`1px solid ${isEditing?"rgba(56,189,248,0.5)":"rgba(255,255,255,0.08)"}` }}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14 }}>
                    <div>
                      <span style={{ fontWeight:700,color:"#38bdf8",fontSize:15 }}>ومضة {i+1}</span>
                      <span style={{ color:"#64748b",fontSize:13,marginRight:10 }}>{DAYS_AR[fd.getDay()]} {formatDate(fd)}</span>
                    </div>
                    {!isEditing&&<button onClick={()=>openEdit(fd)} style={{ padding:"6px 14px",borderRadius:8,border:"none",background:"rgba(56,189,248,0.15)",color:"#38bdf8",cursor:"pointer",fontSize:13,fontWeight:600 }}>{flash?"تعديل":"+ إضافة"}</button>}
                  </div>

                  {isEditing ? (
                    <div style={{ display:"flex",flexDirection:"column",gap:12 }}>
                      <input value={form.title} onChange={e=>setForm(p=>({...p,title:e.target.value}))} placeholder="عنوان الومضة..." style={S.input} />
                      <textarea value={form.content} onChange={e=>setForm(p=>({...p,content:e.target.value}))} placeholder="محتوى الومضة..." rows={4} style={{ ...S.input,resize:"vertical" }} />
                      <div style={{ display:"flex",gap:8,alignItems:"center",flexWrap:"wrap" }}>
                        <span style={{ fontSize:13,color:"#94a3b8" }}>الحالة:</span>
                        {["draft","ready","sent"].map(s=>(
                          <button key={s} onClick={()=>setForm(p=>({...p,status:s}))} style={{ padding:"5px 12px",borderRadius:20,border:"none",cursor:"pointer",fontSize:12,fontWeight:700,background:form.status===s?statusColor[s]:"rgba(255,255,255,0.07)",color:form.status===s?"#0f172a":"#94a3b8" }}>{statusLabel[s]}</button>
                        ))}
                      </div>
                      <div style={{ display:"flex",gap:8 }}>
                        <button onClick={()=>saveFlash(fd)} disabled={saving} style={{ ...S.saveBtn,flex:1,opacity:saving?0.7:1 }}>{saving?"جاري الحفظ...":"💾 حفظ"}</button>
                        <button onClick={()=>setEditFlash(null)} style={{ padding:"10px 18px",borderRadius:8,border:"1px solid rgba(255,255,255,0.1)",background:"none",color:"#94a3b8",cursor:"pointer" }}>إلغاء</button>
                      </div>
                    </div>
                  ) : flash ? (
                    <div>
                      <div style={{ display:"flex",justifyContent:"space-between",marginBottom:8 }}>
                        <span style={{ fontWeight:700,color:"#e2e8f0",fontSize:15 }}>{flash.title||"بدون عنوان"}</span>
                        <span style={{ fontSize:11,padding:"3px 10px",borderRadius:20,background:statusColor[flash.status]+"30",color:statusColor[flash.status],fontWeight:700 }}>{statusLabel[flash.status]}</span>
                      </div>
                      <p style={{ color:"#94a3b8",fontSize:14,margin:"0 0 14px",lineHeight:1.6 }}>{flash.content||"لا يوجد محتوى"}</p>
                      <div style={{ borderTop:"1px solid rgba(255,255,255,0.06)",paddingTop:12 }}>
                        <div style={{ fontSize:12,color:"#64748b",fontWeight:700,marginBottom:8 }}>💬 تعليقات المدير</div>
                        {(comments[key]||[]).map((c,ci)=>(
                          <div key={ci} style={{ background:"rgba(129,140,248,0.08)",borderRadius:8,padding:"8px 12px",marginBottom:6,fontSize:13 }}>
                            <span style={{ color:"#818cf8",fontWeight:700 }}>{c.author}: </span>
                            <span style={{ color:"#cbd5e1" }}>{c.text}</span>
                          </div>
                        ))}
                        <div style={{ display:"flex",gap:8,marginTop:8 }}>
                          <input value={commentInput[key]||""} onChange={e=>setCommentInput(p=>({...p,[key]:e.target.value}))} placeholder="أضف تعليق..." style={{ ...S.input,padding:"8px 12px",fontSize:13 }} onKeyDown={e=>e.key==="Enter"&&addComment(key)} />
                          <button onClick={()=>addComment(key)} style={{ padding:"8px 14px",borderRadius:8,border:"none",background:"rgba(129,140,248,0.2)",color:"#818cf8",cursor:"pointer",fontWeight:700 }}>إرسال</button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p style={{ color:"#475569",fontSize:13,margin:0 }}>لم تُضَف ومضة بعد.</p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── REMINDERS ── */}
        {view === "reminders" && (
          <div>
            <h2 style={{ fontSize:18,fontWeight:700,marginBottom:8 }}>🔔 التذكيرات والجدول</h2>
            <p style={{ color:"#64748b",fontSize:13,marginBottom:24 }}>إرسال الاثنين الأول والثالث — تذكير الأحد قبلها</p>
            {flashDays.map((fd,i)=>{
              const sun=getSunday(fd), key=getFlashKey(fd), flash=flashes[key];
              return (
                <div key={i}>
                  <div style={{ display:"flex",alignItems:"center",gap:12,padding:"14px 18px",borderRadius:12,background:isToday(sun)?"rgba(245,158,11,0.15)":"rgba(255,255,255,0.03)",border:isToday(sun)?"1px solid rgba(245,158,11,0.5)":"1px solid rgba(255,255,255,0.06)",marginBottom:6 }}>
                    <div style={{ width:36,height:36,borderRadius:"50%",background:"rgba(245,158,11,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18 }}>🔔</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700,fontSize:14,color:"#f59e0b" }}>تذكير — مراجعة ومضة {i+1}</div>
                      <div style={{ fontSize:12,color:"#94a3b8",marginTop:2 }}>{DAYS_AR[sun.getDay()]} {formatDate(sun)}</div>
                    </div>
                    {isToday(sun)&&<span style={{ fontSize:11,padding:"4px 10px",borderRadius:20,background:"#f59e0b",color:"#0f172a",fontWeight:800 }}>اليوم!</span>}
                  </div>
                  <div style={{ display:"flex",alignItems:"center",gap:12,padding:"14px 18px",borderRadius:12,background:isToday(fd)?"rgba(56,189,248,0.15)":"rgba(255,255,255,0.03)",border:isToday(fd)?"1px solid rgba(56,189,248,0.5)":"1px solid rgba(255,255,255,0.06)",marginBottom:16,marginRight:24 }}>
                    <div style={{ width:36,height:36,borderRadius:"50%",background:"rgba(56,189,248,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:18 }}>⚡</div>
                    <div style={{ flex:1 }}>
                      <div style={{ fontWeight:700,fontSize:14,color:"#38bdf8" }}>إرسال ومضة {i+1}{flash?.title?` — ${flash.title}`:""}</div>
                      <div style={{ fontSize:12,color:"#94a3b8",marginTop:2 }}>{DAYS_AR[fd.getDay()]} {formatDate(fd)}</div>
                    </div>
                    {flash&&<span style={{ fontSize:11,padding:"4px 10px",borderRadius:20,background:statusColor[flash.status]+"30",color:statusColor[flash.status],fontWeight:700 }}>{statusLabel[flash.status]}</span>}
                    {isToday(fd)&&<span style={{ fontSize:11,padding:"4px 10px",borderRadius:20,background:"#38bdf8",color:"#0f172a",fontWeight:800 }}>اليوم!</span>}
                  </div>
                </div>
              );
            })}
            <div style={{ background:"rgba(129,140,248,0.06)",border:"1px solid rgba(129,140,248,0.15)",borderRadius:12,padding:18,marginTop:8 }}>
              <div style={{ fontWeight:700,color:"#818cf8",marginBottom:10,fontSize:14 }}>📋 طريقة الاستخدام</div>
              <div style={{ display:"flex",flexDirection:"column",gap:8,fontSize:13,color:"#94a3b8",lineHeight:1.7 }}>
                <span>١. أضف محتوى الومضة من <strong style={{ color:"#e2e8f0" }}>إدارة الومضات</strong></span>
                <span>٢. غيّر الحالة إلى <strong style={{ color:"#3b82f6" }}>جاهزة</strong> لما تخلص</span>
                <span>٣. المدير يشوف التنبيه تلقائياً يوم الأحد والاثنين</span>
                <span>٤. المدير يعلق مباشرة على أي ومضة</span>
                <span>٥. غيّر الحالة إلى <strong style={{ color:"#10b981" }}>تم الإرسال</strong> بعد التعميم</span>
                <span>٦. <strong style={{ color:"#38bdf8" }}>البيانات تتزامن تلقائياً 🔄 بين أنت والمدير</strong></span>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
