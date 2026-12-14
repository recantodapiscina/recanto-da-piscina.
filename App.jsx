
import React, { useEffect, useMemo, useState } from "react";
import { supabase, isSupabaseConfigured } from "./supabase";
import { Waves, CalendarDays, Sun, ShieldCheck, LogIn, LogOut, Check, X, Copy, Menu, ChevronLeft, ChevronRight } from "lucide-react";

const PIX = "85920108419";
const WHATSAPP = "5585920108419";
const INSTAGRAM = "https://www.instagram.com/recantodapiscina.ofc/";

const BOOKING_TYPES = {
  diurna: { label: "Diurna", price: 400, deposit: 200, entry: "08h", exit: "20h", days: 1 },
  noturna: { label: "Noturna", price: 550, deposit: 275, entry: "20h", exit: "08h do dia seguinte", days: 2 },
  dois_dias: { label: "Dois dias (diurnos)", price: 800, deposit: 400, entry: "08h do primeiro dia", exit: "20h do segundo dia", days: 2 }
};
const PRICE = BOOKING_TYPES.diurna.price;
const DEPOSIT = BOOKING_TYPES.diurna.deposit;

function bookingDates(start, type) {
  if (!start || !BOOKING_TYPES[type]) return [];
  const days = type === "diurna" ? 1 : 2;
  const [y, m, d] = start.split("-").map(Number);
  const date = new Date(y, m - 1, d, 12);
  return Array.from({ length: days }, (_, i) => {
    const current = new Date(date);
    current.setDate(date.getDate() + i);
    return localDateISO(current);
  });
}

function money(value) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
}

function localDateISO(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDate(value) {
  if (!value) return "";
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR");
}

function BookingCalendar({ value, onChange, booked, today }) {
  const [month, setMonth] = useState(() => {
    const selected = value ? new Date(`${value}T12:00:00`) : new Date();
    return new Date(selected.getFullYear(), selected.getMonth(), 1);
  });

  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const monthLabel = month.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const cells = [...Array(firstWeekday).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  while (cells.length % 7) cells.push(null);

  const previousMonth = () => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1));
  const nextMonth = () => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1));
  const currentMonth = new Date(today + "T12:00:00");
  const canGoBack = month.getFullYear() > currentMonth.getFullYear() || month.getMonth() > currentMonth.getMonth();

  return <div className="booking-calendar" aria-label="Calendário de disponibilidade">
    <div className="calendar-heading">
      <strong>{monthLabel}</strong>
      <div className="calendar-nav">
        <button type="button" onClick={previousMonth} disabled={!canGoBack} aria-label="Mês anterior"><ChevronLeft size={19}/></button>
        <button type="button" onClick={nextMonth} aria-label="Próximo mês"><ChevronRight size={19}/></button>
      </div>
    </div>

    <div className="calendar-grid calendar-weekdays">
      {['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((day, i) => <span key={i}>{day}</span>)}
    </div>

    <div className="calendar-grid calendar-days">
      {cells.map((day, i) => {
        if (!day) return <span className="calendar-empty" key={`empty-${i}`} />;

        const date = new Date(month.getFullYear(), month.getMonth(), day);
        const iso = localDateISO(date);
        const unavailable = iso < today || booked.has(iso);
        const selected = value === iso;

        return <button
          key={iso}
          type="button"
          className={`${unavailable ? 'unavailable' : ''} ${selected ? 'selected' : ''} ${booked.has(iso) ? 'booked' : ''}`}
          disabled={unavailable}
          onClick={() => onChange(iso)}
          aria-label={`${day} de ${monthLabel}${booked.has(iso) ? ', indisponível' : ''}`}
          aria-pressed={selected}
          title={booked.has(iso) ? 'Data já reservada' : undefined}
        >{day}</button>;
      })}
    </div>

    <div className="calendar-legend">
      <span><i className="legend-free"/> Disponível</span>
      <span><i className="legend-booked"/> Indisponível</span>
    </div>

    {value && <p className="selected-date">Data escolhida: <strong>{formatDate(value)}</strong></p>}
  </div>;
}

export default function App() {
  const [view, setView] = useState("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [booked, setBooked] = useState([]);
  const [loadingDates, setLoadingDates] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ nome_cliente: "", telefone: "", data_reserva: "", tipo_reserva: "diurna", observacoes: "" });
  const [whatsAppMessage, setWhatsAppMessage] = useState("");
  const [session, setSession] = useState(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [adminRows, setAdminRows] = useState([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const today = localDateISO(new Date());

  async function loadBookedDates() {
    if (!supabase) return;
    setLoadingDates(true);
    const { data, error } = await supabase.rpc("datas_reservadas");
    if (!error && Array.isArray(data)) setBooked(data.map(row => row.data_reserva));
    setLoadingDates(false);
  }

  async function loadAdminRows() {
    if (!supabase || !session) return;
    setAdminLoading(true);

    const { data, error } = await supabase.from("reservas")
      .select("id,nome_cliente,telefone,data_reserva,data_fim,tipo_reserva,observacoes,valor_total,valor_sinal,status,criado_em")
      .order("data_reserva", { ascending: true });

    if (error) setNotice(`Não foi possível carregar as reservas: ${error.message}`);
    else setAdminRows(data || []);

    setAdminLoading(false);
  }

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => setSession(data.session));

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));

    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => { loadBookedDates(); }, []);
  useEffect(() => { if (session) loadAdminRows(); }, [session]);

  const isBooked = useMemo(() => new Set(booked), [booked]);

  async function submitBooking(event) {
    event.preventDefault();
    setNotice("");

    if (!supabase) return setNotice("O site ainda precisa ser conectado ao Supabase. Configure o arquivo .env conforme o guia.");
    if (!form.data_reserva) return setNotice("Selecione uma data disponível no calendário.");
    if (form.data_reserva < today) return setNotice("Escolha uma data futura.");

    const dates = bookingDates(form.data_reserva, form.tipo_reserva);

    if (dates.some(date => isBooked.has(date))) {
      return setNotice("Um ou mais dias desse período já estão reservados. Escolha outra data.");
    }

    const selected = BOOKING_TYPES[form.tipo_reserva];
    const endDate = dates[dates.length - 1];

    setSending(true);

    const { error } = await supabase.from("reservas").insert({
      nome_cliente: form.nome_cliente,
      telefone: form.telefone,
      data_reserva: form.data_reserva,
      data_fim: endDate,
      tipo_reserva: form.tipo_reserva,
      observacoes: form.observacoes,
      valor_total: selected.price,
      valor_sinal: selected.deposit,
      status: "pendente"
    });

    setSending(false);

    if (error) {
      if (error.code === "23505" || error.code === "23P01") {
        setNotice("Uma data desse período acabou de ficar indisponível. Escolha outra.");
      } else {
        setNotice(`Não foi possível enviar sua solicitação: ${error.message}`);
      }
      return;
    }

    const message = `Olá! Acabei de solicitar uma reserva no Recanto da Piscina.
Nome: ${form.nome_cliente}
Telefone: ${form.telefone}
Tipo: ${selected.label}
Entrada: ${selected.entry}
Saída: ${selected.exit}
Data: ${formatDate(form.data_reserva)}${endDate !== form.data_reserva ? ` até ${formatDate(endDate)}` : ""}
Total: ${money(selected.price)}
Sinal (50%): ${money(selected.deposit)}
Chave PIX: ${PIX}
Vou enviar o comprovante por aqui.`;

    setWhatsAppMessage(message);

    setNotice("Solicitação enviada! Para encaminhar os dados e o comprovante, toque no botão do WhatsApp. A reserva só será confirmada após a conferência do PIX e aprovação do proprietário.");

    setForm({ nome_cliente: "", telefone: "", data_reserva: "", tipo_reserva: "diurna", observacoes: "" });

    loadBookedDates();
  }

  async function login(event) {
    event.preventDefault();
    setNotice("");

    if (!supabase) return setNotice("Configure primeiro a conexão com o Supabase.");

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) setNotice(`Não foi possível entrar: ${error.message}`);
    else {
      setView("admin");
      setPassword("");
    }
  }

  async function logout() {
    await supabase?.auth.signOut();
    setView("home");
    setAdminRows([]);
  }

  async function updateStatus(id, status) {
    setNotice("");

    const { error } = await supabase.from("reservas").update({ status }).eq("id", id);

    if (error) {
      setNotice(`Não foi possível atualizar: ${error.message}`);
    } else {
      setNotice(status === "aprovada" ? "Reserva aprovada." : "Reserva recusada.");
      loadAdminRows();
      loadBookedDates();
    }
  }

  async function copyPix() {
    try {
      await navigator.clipboard.writeText(PIX);
      setNotice("Chave PIX copiada.");
    } catch {
      setNotice(`Chave PIX: ${PIX}`);
    }
  }

  return <div className="app-shell">
    <header className="topbar">
      <a className="brand" href="#" onClick={() => { setView("home"); setMenuOpen(false); }}>
        <span className="brand-mark"><Waves size={26}/></span>
        <span><strong>RECANTO</strong><small>DA PISCINA</small></span>
      </a>

      <button className="menu-toggle" onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menu"><Menu/></button>

      <nav className={menuOpen ? "nav open" : "nav"}>
        <button onClick={() => { setView("home"); setMenuOpen(false); }}>Início</button>
        <a href="#reservar" onClick={() => setMenuOpen(false)}>Reservar</a>
        <button onClick={() => { setView(session ? "admin" : "login"); setMenuOpen(false); }}>Área do proprietário</button>
      </nav>
    </header>

    <main>
      {view === "home" && <>
        <section className="hero">
          <div className="hero-content">
            <span className="eyebrow"><Sun size={15}/> SEU DIA DE DESCANSO COMEÇA AQUI</span>
            <h1>Um lugar para<br/><em>aproveitar o dia.</em></h1>
            <p>Reúna a família e os amigos para uma diária especial no Recanto da Piscina.</p>
            <a className="primary-btn" href="#reservar">Consultar disponibilidade <CalendarDays size={18}/></a>
          </div>

          <div className="hero-art" aria-label="Ilustração de piscina">
            <div className="sun-disc"></div>
            <div className="pool"><div className="pool-wave"></div><div className="float"></div></div>
          </div>
        </section>

        <section className="details">
          <div className="detail">
            <span className="detail-icon"><Sun/></span>
            <div><small>ALUGUEL DIURNO</small><strong>{money(400)}</strong><p>08h às 20h · Sinal {money(200)}</p></div>
          </div>

          <div className="detail">
            <span className="detail-icon"><Waves/></span>
            <div><small>ALUGUEL NOTURNO</small><strong>{money(550)}</strong><p>20h às 08h · Sinal {money(275)}</p></div>
          </div>

          <div className="detail">
            <span className="detail-icon"><CalendarDays/></span>
            <div><small>DOIS DIAS</small><strong>{money(800)}</strong><p>08h do 1º dia às 20h do 2º · Sinal {money(400)}</p></div>
          </div>
        </section>

        <section className="booking-section" id="reservar">
          <div className="section-heading">
            <span className="eyebrow">FAÇA SUA SOLICITAÇÃO</span>
            <h2>Solicite sua reserva</h2>
            <p>Escolha o tipo de aluguel e uma data disponível. A reserva será confirmada após a conferência do PIX e aprovação do proprietário.</p>
          </div>

          <div className="booking-grid">
            <form className="booking-card" onSubmit={submitBooking}>
              <label>Nome completo
                <input required value={form.nome_cliente} onChange={e => setForm({...form, nome_cliente:e.target.value})} placeholder="Seu nome"/>
              </label>

              <label>Telefone / WhatsApp
                <input required type="tel" value={form.telefone} onChange={e => setForm({...form, telefone:e.target.value})} placeholder="(00) 00000-0000"/>
              </label>

              <label>Tipo de aluguel
                <select required value={form.tipo_reserva} onChange={e => { setForm({...form, tipo_reserva:e.target.value}); setNotice(""); }}>
                  <option value="diurna">Diurno · 08h às 20h · R$ 400</option>
                  <option value="noturna">Noturno · 20h às 08h do dia seguinte · R$ 550</option>
                  <option value="dois_dias">Dois dias · 08h do primeiro dia às 20h do segundo · R$ 800</option>
                </select>
              </label>

              <div className="booking-summary">
                <strong>{BOOKING_TYPES[form.tipo_reserva].label}: {money(BOOKING_TYPES[form.tipo_reserva].price)}</strong>
                <span>Sinal de 50%: {money(BOOKING_TYPES[form.tipo_reserva].deposit)} · Restante no dia da locação</span>
                <small>Este tipo de reserva bloqueia {form.tipo_reserva === "diurna" ? "1 dia" : "2 dias"} no calendário, incluindo o dia seguinte quando aplicável.</small>
              </div>

              <div className="date-field">
                <span className="field-label">Data de entrada</span>
                <BookingCalendar value={form.data_reserva} onChange={date => { setForm({...form, data_reserva:date}); setNotice(""); }} booked={isBooked} today={today}/>
                <input type="text" required tabIndex={-1} aria-hidden="true" className="date-validation" value={form.data_reserva} readOnly/>
              </div>

              <label>Observações <span className="optional">(opcional)</span>
                <textarea rows="3" value={form.observacoes} onChange={e => setForm({...form, observacoes:e.target.value})} placeholder="Conte algo que precisamos saber"/>
              </label>

              <button className="primary-btn full" disabled={sending}>
                {sending ? "Enviando..." : "Enviar solicitação"}
              </button>

              <p className="form-foot">O sinal de 50% não é devolvido em caso de desistência. Reservas acima de dois dias são combinadas diretamente pelo WhatsApp.</p>
            </form>

            <aside className="info-card">
              <h3>Valores e pagamento</h3>
              <div className="price-line"><span>Diurno · 08h às 20h</span><strong>{money(400)}</strong></div>
              <div className="price-line"><span>Noturno · 20h às 08h</span><strong>{money(550)}</strong></div>
              <div className="price-line"><span>Dois dias diurnos</span><strong>{money(800)}</strong></div>

              <div className="pix-box">
                <small>CHAVE PIX (CELULAR)</small>
                <strong>{PIX}</strong>
                <button type="button" onClick={copyPix}><Copy size={15}/> Copiar chave</button>
              </div>

              <p className="small-note">Pague o sinal de 50% para solicitar a reserva. Envie o comprovante pelo WhatsApp. A confirmação depende da aprovação do proprietário.</p>
              <p className="small-note">Datas comemorativas: valor sob consulta. Acima de dois dias: atendimento direto pelo WhatsApp.</p>

              <a className="contact-link whatsapp-link" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">Falar pelo WhatsApp</a>
              <a className="contact-link instagram-link" href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram @recantodapiscina.ofc</a>
            </aside>
          </div>

          {notice && <div className="notice" role="status">{notice}</div>}

          {whatsAppMessage && <a className="primary-btn full whatsapp-submit" href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(whatsAppMessage)}`} target="_blank" rel="noreferrer">Enviar dados e comprovante pelo WhatsApp</a>}

          <div className="calendar-note">
            <span className="dot"></span>
            {loadingDates ? "Atualizando disponibilidade..." : "As datas aprovadas ficam indisponíveis. Consulte antes de enviar sua solicitação."}
          </div>
        </section>
      </>}

      {view === "login" && <section className="auth-wrap">
        <form className="auth-card" onSubmit={login}>
          <span className="detail-icon"><ShieldCheck/></span>
          <h2>Área do proprietário</h2>
          <p>Entre com o e-mail e a senha cadastrados no Supabase.</p>

          <label>E-mail
            <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com"/>
          </label>

          <label>Senha
            <input type="password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Sua senha"/>
          </label>

          <button className="primary-btn full"><LogIn size={17}/> Entrar</button>
          <button type="button" className="text-btn" onClick={() => setView("home")}>Voltar ao site</button>
          {notice && <div className="notice">{notice}</div>}
        </form>
      </section>}

      {view === "admin" && <section className="admin-wrap">
        <div className="admin-head">
          <div><span className="eyebrow">PAINEL PRIVADO</span><h2>Solicitações de reserva</h2></div>
          <button className="outline-btn" onClick={logout}><LogOut size={16}/> Sair</button>
        </div>

        {!session ? <p>Faça login para acessar o painel.</p> :
          adminLoading ? <p>Carregando reservas...</p> :
          adminRows.length === 0 ? <div className="empty-state">Nenhuma solicitação recebida ainda.</div> :
          <div className="reservations">
            {adminRows.map(row => <article className="reservation" key={row.id}>
              <div className="reservation-main">
                <div><strong>{row.nome_cliente}</strong><p>{row.telefone}</p></div>
                <span className={`status ${row.status}`}>{row.status}</span>
              </div>

              <div className="reservation-meta">
                <span><CalendarDays size={15}/> {formatDate(row.data_reserva)}{row.data_fim && row.data_fim !== row.data_reserva ? ` até ${formatDate(row.data_fim)}` : ""}</span>
                <span>{BOOKING_TYPES[row.tipo_reserva]?.label || "Reserva"} </span>
                <span>Total: {money(row.valor_total)}</span>
                <span>Sinal: {money(row.valor_sinal)}</span>
              </div>

              {row.observacoes && <p className="obs">{row.observacoes}</p>}

              {row.status === "pendente" && <div className="actions">
                <button className="approve" onClick={() => updateStatus(row.id, "aprovada")}><Check size={16}/> Aprovar</button>
                <button className="reject" onClick={() => updateStatus(row.id, "recusada")}><X size={16}/> Recusar</button>
              </div>}
            </article>)}
          </div>
        }

        {notice && <div className="notice">{notice}</div>}
      </section>}
    </main>

    <footer>
      <div className="footer-brand"><Waves/> <strong>RECANTO DA PISCINA</strong></div>
      <p>Um espaço para viver bons momentos.</p>
      <div className="footer-contacts">
        <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noreferrer">WhatsApp · (85) 92010-8419</a>
        <a href={INSTAGRAM} target="_blank" rel="noreferrer">Instagram · @recantodapiscina.ofc</a>
      </div>
      <small>© {new Date().getFullYear()} Recanto da Piscina</small>
    </footer>

    {!isSupabaseConfigured && <div className="setup-banner">Prévia do site: configure a conexão Supabase seguindo o arquivo LEIA-ME.</div>}
  </div>;
}
