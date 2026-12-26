import { renderToStaticMarkup } from 'react-dom/server';
import { AppData, Transaction } from '../data/types';
import { isCompany } from '../data/member';
import { euros, formatDate } from '../data/utils';
import { LOGO_SRC } from '../assets/logo';
import { printHtml } from './Receipt';

/** Chiffres du bilan d'un exercice (année civile), calculés à partir des données. */
export interface ReportData {
  year: number;
  opening: number;
  income: number;
  expense: number;
  closing: number;
  prevIncome: number;
  prevExpense: number;
  incomeByCat: [string, number, number][]; // catégorie, exercice, exercice précédent
  expenseByCat: [string, number, number][];
  activeMembers: number;
  companies: number;
  newMembers: number;
  subsCount: number;
  subsTotal: number;
  upToDate: number;
  byRate: [string, number, number][]; // tarif, nombre, montant
  advanceCount: number; // cotisations de l'année suivante encaissées pendant l'exercice
  advanceTotal: number;
  donsCount: number;
  donsTotal: number;
  donsByNature: [string, number, number][];
  events: { title: string; date: string; location: string; participants: number }[];
  transactions: Transaction[];
}

const sum = (txs: Transaction[]) => txs.reduce((s, t) => s + t.amount, 0);

const byCategory = (cur: Transaction[], prev: Transaction[]): [string, number, number][] => {
  const map = new Map<string, [number, number]>();
  cur.forEach((t) => { const v = map.get(t.category) ?? [0, 0]; v[0] += t.amount; map.set(t.category, v); });
  prev.forEach((t) => { const v = map.get(t.category) ?? [0, 0]; v[1] += t.amount; map.set(t.category, v); });
  return [...map.entries()].map(([c, [a, b]]) => [c, a, b] as [string, number, number]).sort((x, y) => y[1] - x[1] || y[2] - x[2]);
};

export const computeReport = (d: AppData, year: number): ReportData => {
  const inYear = (date: string, y = year) => date.startsWith(String(y));
  const tx = d.transactions.filter((t) => inYear(t.date));
  const prev = d.transactions.filter((t) => inYear(t.date, year - 1));
  const before = d.transactions.filter((t) => t.date < `${year}-01-01`);
  const opening = d.settings.openingBalance + before.reduce((s, t) => s + (t.type === 'recette' ? t.amount : -t.amount), 0);
  const inc = tx.filter((t) => t.type === 'recette');
  const exp = tx.filter((t) => t.type === 'dépense');
  const income = sum(inc);
  const expense = sum(exp);

  const subs = d.subscriptions.filter((s) => s.year === year);
  const rates = new Map<string, [number, number]>();
  subs.forEach((s) => {
    const k = s.rateLabel || 'Sans tarif précisé';
    const v = rates.get(k) ?? [0, 0];
    rates.set(k, [v[0] + 1, v[1] + s.amount]);
  });
  const advance = d.subscriptions.filter((s) => s.year > year && inYear(s.date));
  const active = d.members.filter((m) => m.active);
  const dons = d.donations.filter((x) => inYear(x.date));
  const natures = new Map<string, [number, number]>();
  dons.forEach((x) => {
    const v = natures.get(x.nature) ?? [0, 0];
    natures.set(x.nature, [v[0] + 1, v[1] + x.amount]);
  });

  return {
    year,
    opening,
    income,
    expense,
    closing: opening + income - expense,
    prevIncome: sum(prev.filter((t) => t.type === 'recette')),
    prevExpense: sum(prev.filter((t) => t.type === 'dépense')),
    incomeByCat: byCategory(inc, prev.filter((t) => t.type === 'recette')),
    expenseByCat: byCategory(exp, prev.filter((t) => t.type === 'dépense')),
    activeMembers: active.length,
    companies: active.filter(isCompany).length,
    newMembers: d.members.filter((m) => m.joinDate && inYear(m.joinDate)).length,
    subsCount: subs.length,
    subsTotal: subs.reduce((s, x) => s + x.amount, 0),
    upToDate: active.filter((m) => subs.some((s) => s.memberId === m.id)).length,
    byRate: [...rates.entries()].map(([k, [n, a]]) => [k, n, a] as [string, number, number]).sort((a, b) => b[2] - a[2]),
    advanceCount: advance.length,
    advanceTotal: advance.reduce((s, x) => s + x.amount, 0),
    donsCount: dons.length,
    donsTotal: dons.reduce((s, x) => s + x.amount, 0),
    donsByNature: [...natures.entries()].map(([k, [n, a]]) => [k, n, a] as [string, number, number]),
    events: d.events
      .filter((e) => inYear(e.date))
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => ({ title: e.title, date: e.date, location: e.location, participants: e.participantIds.length })),
    transactions: [...tx].sort((a, b) => a.date.localeCompare(b.date)),
  };
};

export interface ReportOptions {
  details: boolean; // liste complète des opérations en annexe
  note: string; // mot du trésorier
}

/* Styles du bilan : écran (aperçu) et impression A4. */
export const REPORT_CSS = `
.ar{font-family:'Nunito','Segoe UI',Arial,sans-serif;color:#1d2b2c;background:#fff;max-width:800px;margin:0 auto;padding:36px 40px;font-size:13.5px;line-height:1.45}
.ar h1{font-family:'Poppins','Segoe UI',Arial,sans-serif;font-size:24px;margin:0;color:#00747b}
.ar h2{font-family:'Poppins','Segoe UI',Arial,sans-serif;font-size:15px;margin:26px 0 8px;padding-bottom:4px;border-bottom:2px solid #6cc4c7;color:#00747b;break-after:avoid}
.ar-head{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;border-bottom:3px solid #00939c;padding-bottom:14px}
.ar-logo{height:62px;width:auto;display:block;margin-bottom:6px}
.ar-asso{font-size:12px;color:#5f6f72}
.ar-title{text-align:right}
.ar-title p{margin:4px 0 0;color:#5f6f72;font-size:12px}
.ar-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-top:16px}
.ar-kpi{border:1px solid #d7e7e7;border-radius:8px;padding:8px 10px;break-inside:avoid}
.ar-kpi span{display:block;font-size:10.5px;text-transform:uppercase;letter-spacing:.03em;color:#5f6f72}
.ar-kpi strong{font-size:16px;white-space:nowrap}
.ar-kpi.res strong{color:#1e7a45}.ar-kpi.res.neg strong{color:#b3261e}
.ar table{width:100%;border-collapse:collapse;margin:4px 0}
.ar th,.ar td{padding:5px 8px;border-bottom:1px solid #e3eeee;text-align:left;vertical-align:top}
.ar th{font-size:11px;text-transform:uppercase;letter-spacing:.03em;color:#5f6f72;font-weight:600;background:#f2f8f8}
.ar td.n,.ar th.n{text-align:right;white-space:nowrap}
.ar tr.total td{font-weight:700;border-top:2px solid #00939c;border-bottom:none;background:#f2f8f8}
.ar tr{break-inside:avoid}
.ar .muted{color:#7a898b}
.ar-two{display:grid;grid-template-columns:1fr 1fr;gap:18px}
.ar-facts{display:grid;grid-template-columns:1fr 1fr;gap:4px 18px;margin:0;padding:0;list-style:none}
.ar-facts li{display:flex;justify-content:space-between;border-bottom:1px dotted #cfdede;padding:3px 0}
.ar-note{white-space:pre-wrap;background:#f6faf9;border-left:4px solid #9dcd9c;padding:10px 14px;border-radius:4px}
.ar-sign{display:grid;grid-template-columns:1fr 1fr;gap:30px;margin-top:34px;break-inside:avoid}
.ar-sign div{border-top:1px solid #9aa;padding-top:6px;min-height:70px;font-size:12px;color:#5f6f72}
.ar-approval{margin-top:22px;font-size:12px;color:#5f6f72;break-inside:avoid}
.ar-foot{margin-top:26px;font-size:10.5px;color:#8a9a9b;text-align:center}
.ar-annex{break-before:page}
@media (max-width:640px){.ar{padding:20px 16px}.ar-kpis{grid-template-columns:repeat(2,1fr)}.ar-two,.ar-facts{grid-template-columns:1fr}.ar-head{flex-direction:column}.ar-title{text-align:left}}
@media print{.ar{padding:0;max-width:none}.ar-kpis{grid-template-columns:repeat(5,1fr)}.ar-two{grid-template-columns:1fr 1fr}}
@page{size:A4;margin:14mm 14mm 16mm}
`;

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : '—');
const diff = (a: number, b: number) => {
  if (!b) return <span className="muted">—</span>;
  const v = Math.round(((a - b) / b) * 100);
  return <span className="muted">{v > 0 ? '+' : ''}{v} %</span>;
};

const CatTable: React.FC<{ title: string; rows: [string, number, number][]; total: number; prevTotal: number; year: number }> = ({ title, rows, total, prevTotal, year }) => (
  <table>
    <thead>
      <tr>
        <th>{title}</th>
        <th className="n">{year}</th>
        <th className="n">{year - 1}</th>
      </tr>
    </thead>
    <tbody>
      {rows.length === 0 && (
        <tr><td colSpan={3} className="muted">Aucune opération</td></tr>
      )}
      {rows.map(([c, a, b]) => (
        <tr key={c}>
          <td>{c}</td>
          <td className="n">{a ? euros(a) : '—'}</td>
          <td className="n muted">{b ? euros(b) : '—'}</td>
        </tr>
      ))}
      <tr className="total">
        <td>Total</td>
        <td className="n">{euros(total)}</td>
        <td className="n">{euros(prevTotal)}</td>
      </tr>
    </tbody>
  </table>
);

export const AnnualReportDocument: React.FC<{ data: AppData; report: ReportData; options: ReportOptions }> = ({ data, report: r, options }) => {
  const s = data.settings;
  const result = r.income - r.expense;
  return (
    <div className="ar">
      <div className="ar-head">
        <div>
          <img className="ar-logo" src={LOGO_SRC} alt="" />
          <div className="ar-asso">
            <strong>{s.assoName}</strong>
            {s.assoAddress && <><br />{s.assoAddress}</>}
            {s.assoRegistration && <><br />{s.assoRegistration}</>}
          </div>
        </div>
        <div className="ar-title">
          <h1>Bilan de l'exercice {r.year}</h1>
          <p>Du 1er janvier au 31 décembre {r.year}</p>
          <p>Présenté à l'assemblée générale · édité le {formatDate(new Date().toISOString().slice(0, 10))}</p>
        </div>
      </div>

      <div className="ar-kpis">
        <div className="ar-kpi"><span>Solde au 1er janvier</span><strong>{euros(r.opening)}</strong></div>
        <div className="ar-kpi"><span>Recettes</span><strong>{euros(r.income)}</strong></div>
        <div className="ar-kpi"><span>Dépenses</span><strong>{euros(r.expense)}</strong></div>
        <div className={`ar-kpi res${result < 0 ? ' neg' : ''}`}><span>Résultat</span><strong>{result > 0 ? '+' : ''}{euros(result)}</strong></div>
        <div className="ar-kpi"><span>Solde au 31 décembre</span><strong>{euros(r.closing)}</strong></div>
      </div>

      {options.note.trim() && (
        <>
          <h2>Le mot du trésorier</h2>
          <div className="ar-note">{options.note.trim()}</div>
        </>
      )}

      <h2>Compte de résultat</h2>
      <div className="ar-two">
        <CatTable title="Recettes" rows={r.incomeByCat} total={r.income} prevTotal={r.prevIncome} year={r.year} />
        <CatTable title="Dépenses" rows={r.expenseByCat} total={r.expense} prevTotal={r.prevExpense} year={r.year} />
      </div>
      <table>
        <tbody>
          <tr className="total">
            <td>Résultat de l'exercice (recettes − dépenses)</td>
            <td className="n">{euros(result)}</td>
            <td className="n muted">{r.year - 1} : {euros(r.prevIncome - r.prevExpense)}</td>
          </tr>
        </tbody>
      </table>
      <p className="muted">
        Évolution par rapport à {r.year - 1} : recettes {diff(r.income, r.prevIncome)}, dépenses {diff(r.expense, r.prevExpense)}.
      </p>

      <h2>Membres et cotisations {r.year}</h2>
      <ul className="ar-facts">
        <li><span>Membres actifs</span><strong>{r.activeMembers}</strong></li>
        <li><span>dont entreprises</span><strong>{r.companies}</strong></li>
        <li><span>Nouveaux membres dans l'année</span><strong>{r.newMembers}</strong></li>
        <li><span>Membres actifs à jour de cotisation</span><strong>{r.upToDate} ({pct(r.upToDate, r.activeMembers)})</strong></li>
        <li><span>Cotisations {r.year}</span><strong>{r.subsCount} · {euros(r.subsTotal)}</strong></li>
        <li><span>Cotisations {r.year + 1} déjà encaissées</span><strong>{r.advanceCount} · {euros(r.advanceTotal)}</strong></li>
      </ul>
      {r.byRate.length > 0 && (
        <table>
          <thead><tr><th>Tarif</th><th className="n">Cotisations</th><th className="n">Montant</th></tr></thead>
          <tbody>
            {r.byRate.map(([k, n, a]) => (
              <tr key={k}><td>{k}</td><td className="n">{n}</td><td className="n">{euros(a)}</td></tr>
            ))}
          </tbody>
        </table>
      )}

      <h2>Dons {r.year}</h2>
      {r.donsCount === 0 ? (
        <p className="muted">Aucun don enregistré.</p>
      ) : (
        <table>
          <thead><tr><th>Nature</th><th className="n">Dons</th><th className="n">Montant</th></tr></thead>
          <tbody>
            {r.donsByNature.map(([k, n, a]) => (
              <tr key={k}><td>{k}</td><td className="n">{n}</td><td className="n">{euros(a)}</td></tr>
            ))}
            <tr className="total"><td>Total ({r.donsCount} reçu{r.donsCount > 1 ? 's' : ''} fiscal{r.donsCount > 1 ? 'aux' : ''} émis)</td><td className="n">{r.donsCount}</td><td className="n">{euros(r.donsTotal)}</td></tr>
          </tbody>
        </table>
      )}

      <h2>Activités {r.year}</h2>
      {r.events.length === 0 ? (
        <p className="muted">Aucun événement enregistré.</p>
      ) : (
        <table>
          <thead><tr><th>Date</th><th>Événement</th><th>Lieu</th><th className="n">Participants</th></tr></thead>
          <tbody>
            {r.events.map((e, i) => (
              <tr key={i}><td>{formatDate(e.date.slice(0, 10))}</td><td>{e.title}</td><td>{e.location}</td><td className="n">{e.participants}</td></tr>
            ))}
          </tbody>
        </table>
      )}

      <div className="ar-sign">
        <div>Le trésorier / la trésorière<br />Nom et signature</div>
        <div>Le président / la présidente{s.signatoryName ? ` (${s.signatoryName})` : ''}<br />Signature</div>
      </div>
      <p className="ar-approval">
        Comptes approuvés par l'assemblée générale du ____ / ____ / ________ &nbsp;·&nbsp; Pour ____ &nbsp; Contre ____ &nbsp; Abstentions ____
      </p>

      {options.details && (
        <div className="ar-annex">
          <h2>Annexe — détail des opérations {r.year} ({r.transactions.length})</h2>
          <table>
            <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th className="n">Recette</th><th className="n">Dépense</th></tr></thead>
            <tbody>
              {r.transactions.map((t) => (
                <tr key={t.id}>
                  <td>{formatDate(t.date)}</td>
                  <td>{t.label}{t.note ? <><br /><span className="muted">{t.note}</span></> : null}</td>
                  <td>{t.category}</td>
                  <td className="n">{t.type === 'recette' ? euros(t.amount) : ''}</td>
                  <td className="n">{t.type === 'dépense' ? euros(t.amount) : ''}</td>
                </tr>
              ))}
              <tr className="total"><td colSpan={3}>Totaux</td><td className="n">{euros(r.income)}</td><td className="n">{euros(r.expense)}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="ar-foot">{s.assoName} — bilan de l'exercice {r.year}</p>
    </div>
  );
};

export const printAnnualReport = (data: AppData, report: ReportData, options: ReportOptions): boolean =>
  printHtml(
    [renderToStaticMarkup(<AnnualReportDocument data={data} report={report} options={options} />)],
    `Bilan ${report.year} – ${data.settings.assoName}`,
    REPORT_CSS,
  );
