import { useMemo, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonCard,
  IonChip,
  IonCardContent,
  IonCardHeader,
  IonCardTitle,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemDivider,
  IonItemGroup,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonSearchbar,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { add, documentTextOutline, personAddOutline, chatbubbleEllipsesOutline, checkmark, closeCircle, cloudUploadOutline, downloadOutline, heart, link, trash, walletOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { Category, Transaction, TransactionType } from '../data/types';
import { categoriesFor } from '../data/categories';
import { currentYear, downloadFile, euros, formatDate, normalize, toCsv } from '../data/utils';
import TransactionForm from '../components/TransactionForm';
import LinkMemberModal from '../components/LinkMemberModal';
import BankImportModal from '../components/BankImport';
import ReceiptModal from '../components/Receipt';
import FiscalReceiptModal from '../components/FiscalReceipt';
import { Donation, Subscription } from '../data/types';

type Filter = 'toutes' | 'recette' | 'dépense';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const Treasury: React.FC = () => {
  const store = useStore();
  const { transactions, balance, deleteTransaction, subscriptions, members, settings, donations } = store;
  const [fiscal, setFiscal] = useState<Donation | undefined>();
  const [receipt, setReceipt] = useState<Subscription | undefined>();
  const [filter, setFilter] = useState<Filter>('toutes');
  const [cats, setCats] = useState<Category[]>([]); // vide = toutes les catégories
  const [query, setQuery] = useState('');
  const [linking, setLinking] = useState<Transaction>();
  const [cotisYear, setCotisYear] = useState<number | null>(null); // filtre : cotisations d'une année donnée
  const [unlinkedOnly, setUnlinkedOnly] = useState(false);
  const [presentToast] = useIonToast();
  const [breakdown, setBreakdown] = useState<TransactionType>('dépense');
  const [year, setYear] = useState(currentYear());
  const [formOpen, setFormOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | undefined>();
  const [presentAlert] = useIonAlert();

  const years = useMemo(() => {
    const set = new Set(transactions.map((t) => Number(t.date.slice(0, 4))));
    set.add(currentYear());
    return [...set].sort((a, b) => b - a);
  }, [transactions]);

  const yearTx = transactions.filter((t) => t.date.startsWith(String(year)));
  const subYear = (t: Transaction) => (t.subscriptionId ? subscriptions.find((s) => s.id === t.subscriptionId)?.year : undefined);
  /** Cotisations encaissées pendant l'exercice, regroupées par année de cotisation. */
  const cotisByYear = useMemo(() => {
    const map = new Map<number | 'sans', { n: number; total: number }>();
    yearTx
      .filter((t) => t.type === 'recette' && (t.subscriptionId || t.category === 'Cotisations'))
      .forEach((t) => {
        const k = subYear(t) ?? 'sans';
        const e = map.get(k) ?? { n: 0, total: 0 };
        map.set(k, { n: e.n + 1, total: e.total + t.amount });
      });
    return [...map.entries()].sort((a, b) => (a[0] === 'sans' ? 1 : b[0] === 'sans' ? -1 : (b[0] as number) - (a[0] as number)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearTx, subscriptions]);
  const isUnlinkedCotisation = (t: Transaction) => t.type === 'recette' && t.category === 'Cotisations' && !t.subscriptionId;
  const unlinkedCount = yearTx.filter(isUnlinkedCotisation).length;
  const income = yearTx.filter((t) => t.type === 'recette').reduce((s, t) => s + t.amount, 0);
  const expense = yearTx.filter((t) => t.type === 'dépense').reduce((s, t) => s + t.amount, 0);

  const byCategory = useMemo(() => {
    const map = new Map<Category, number>();
    yearTx.filter((t) => t.type === breakdown).forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + t.amount));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [yearTx, breakdown]);
  const breakdownTotal = breakdown === 'dépense' ? expense : income;

  /** Catégories présentes dans l'exercice (pour les filtres), avec le nombre d'opérations. */
  const yearCats = useMemo(() => {
    const map = new Map<Category, number>();
    yearTx
      .filter((t) => filter === 'toutes' || t.type === filter)
      .forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + 1));
    const known = categoriesFor(store.categories, filter === 'toutes' ? undefined : filter);
    const all = [...known, ...[...map.keys()].filter((c) => !known.includes(c)).sort()];
    return all.filter((c) => map.has(c) || cats.includes(c)).map((c) => [c, map.get(c) ?? 0] as const);
  }, [yearTx, filter, cats, store.categories]);

  const toggleCat = (c: Category) => setCats((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c]));
  const q = normalize(query.trim());
  const shown = yearTx
    .filter((t) => filter === 'toutes' || t.type === filter)
    .filter((t) => cats.length === 0 || cats.includes(t.category))
    .filter((t) => !unlinkedOnly || isUnlinkedCotisation(t))
    .filter((t) => cotisYear === null || subYear(t) === cotisYear)
    .filter((t) => {
      if (!q) return true;
      // tous les mots cherchés doivent apparaître (libellé, catégorie, commentaire ou montant)
      const text = normalize(`${t.label} ${t.category} ${t.note ?? ''} ${euros(t.amount)} ${t.amount}`);
      return q.split(/\s+/).every((w) => text.includes(w));
    })
    .sort((a, b) => b.date.localeCompare(a.date));
  const filtered = cats.length > 0 || !!q || filter !== 'toutes' || unlinkedOnly || cotisYear !== null;
  const shownIn = shown.filter((t) => t.type === 'recette').reduce((s, t) => s + t.amount, 0);
  const shownOut = shown.filter((t) => t.type === 'dépense').reduce((s, t) => s + t.amount, 0);
  const resetFilters = () => { setCats([]); setQuery(''); setFilter('toutes'); setUnlinkedOnly(false); setCotisYear(null); };

  // groupement par mois
  const groups = useMemo(() => {
    const g = new Map<number, Transaction[]>();
    shown.forEach((t) => {
      const month = Number(t.date.slice(5, 7)) - 1;
      g.set(month, [...(g.get(month) ?? []), t]);
    });
    return [...g.entries()];
  }, [shown]);

  const openNew = () => {
    setEditing(undefined);
    setFormOpen(true);
  };


  const openEdit = (t: Transaction) => {
    if (t.donationId) {
      // recette issue d'un don : on affiche son reçu fiscal (modification depuis la page Dons)
      const don = donations.find((d) => d.id === t.donationId);
      if (don) setFiscal(don);
      return;
    }
    if (t.subscriptionId) {
      // recette issue d'une cotisation : on affiche son reçu (modification depuis la fiche membre)
      const sub = subscriptions.find((s) => s.id === t.subscriptionId);
      if (sub) setReceipt(sub);
      return;
    }
    setEditing(t);
    setFormOpen(true);
  };

  const confirmDelete = (t: Transaction) =>
    presentAlert({
      header: "Supprimer l'opération ?",
      message: t.subscriptionId
        ? `${t.label} — la cotisation associée sera aussi supprimée.`
        : t.donationId
          ? `${t.label} — le don et son reçu fiscal seront aussi supprimés.`
          : t.label,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Supprimer', role: 'destructive', handler: () => deleteTransaction(t.id) },
      ],
    });

  const exportCsv = () => {
    const rows = [
      ['Date', 'Type', 'Libellé', 'Catégorie', 'Année de cotisation', 'Montant', 'Commentaire'],
      ...[...shown]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) => [t.date, t.type, t.label, t.category, String(subYear(t) ?? ''), (t.type === 'recette' ? t.amount : -t.amount).toFixed(2).replace('.', ','), t.note ?? '']),
    ];
    const suffix = cats.length === 1 ? `-${normalize(cats[0]).replace(/[^a-z0-9]+/g, '-')}` : filtered ? '-filtre' : '';
    downloadFile(`tresorerie-${year}${suffix}.csv`, toCsv(rows), 'text/csv');
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Trésorerie</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => setImportOpen(true)} aria-label="Importer un relevé bancaire">
              <IonIcon slot="start" icon={cloudUploadOutline} /> <span className="hide-sm">Importer</span>
            </IonButton>
            <IonButton routerLink="/bilan" aria-label="Bilan annuel">
              <IonIcon slot="start" icon={documentTextOutline} /> <span className="hide-sm">Bilan</span>
            </IonButton>
            <IonButton routerLink="/dons" aria-label="Dons">
              <IonIcon slot="start" icon={heart} /> <span className="hide-sm">Dons</span>
            </IonButton>
            <IonButton onClick={exportCsv} aria-label="Exporter en CSV">
              <IonIcon slot="icon-only" icon={downloadOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="stat-grid">
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Solde actuel</div>
              <div className="stat-value" style={{ color: balance < 0 ? 'var(--ion-color-danger)' : undefined }}>{euros(balance)}</div>
            </IonCardContent>
          </IonCard>
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Résultat {year}</div>
              <div className="stat-value" style={{ color: income - expense < 0 ? 'var(--ion-color-danger)' : undefined }}>
                {euros(income - expense)}
              </div>
            </IonCardContent>
          </IonCard>
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Recettes {year}</div>
              <div className="stat-value amount in">{euros(income)}</div>
            </IonCardContent>
          </IonCard>
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Dépenses {year}</div>
              <div className="stat-value amount out">{euros(expense)}</div>
            </IonCardContent>
          </IonCard>
        </div>

        {(income > 0 || expense > 0) && (
          <IonCard>
            <IonCardHeader className="breakdown-header">
              <IonCardTitle>Répartition par catégorie</IonCardTitle>
              <IonSegment value={breakdown} onIonChange={(e) => setBreakdown(e.detail.value as TransactionType)} className="breakdown-segment">
                <IonSegmentButton value="dépense"><IonLabel>Dépenses</IonLabel></IonSegmentButton>
                <IonSegmentButton value="recette"><IonLabel>Recettes</IonLabel></IonSegmentButton>
              </IonSegment>
            </IonCardHeader>
            <IonCardContent>
              {byCategory.length === 0 && <p>Aucune {breakdown === 'dépense' ? 'dépense' : 'recette'} en {year}.</p>}
              {byCategory.map(([cat, total]) => {
                const active = cats.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    className={`breakdown-row${active ? ' active' : ''}`}
                    aria-pressed={active}
                    title={active ? 'Retirer ce filtre' : 'Afficher seulement cette catégorie'}
                    onClick={() => {
                      if (!active) setFilter(breakdown);
                      toggleCat(cat);
                    }}
                  >
                    <div className="progress-row">
                      <span>{cat}</span>
                      <span className="amount">
                        {euros(total)} <small>({Math.round((total / breakdownTotal) * 100)} %)</small>
                      </span>
                    </div>
                    <div className="breakdown-track">
                      <div
                        className={`breakdown-bar ${breakdown === 'dépense' ? 'out' : 'in'}`}
                        style={{ width: `${(total / breakdownTotal) * 100}%` }}
                      />
                    </div>
                  </button>
                );
              })}
              {byCategory.length > 0 && <IonNote className="breakdown-hint">Touchez une catégorie pour filtrer les opérations.</IonNote>}
            </IonCardContent>
          </IonCard>
        )}

        {cotisByYear.length > 0 && (
          <IonCard>
            <IonCardHeader>
              <IonCardTitle>Cotisations encaissées en {year}, par année</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              {cotisByYear.map(([y, v]) => {
                const active = y === 'sans' ? unlinkedOnly : cotisYear === y;
                return (
                  <button
                    key={y}
                    type="button"
                    className={`breakdown-row cotis-year-row${active ? ' active' : ''}`}
                    aria-pressed={active}
                    onClick={() => {
                      if (y === 'sans') {
                        setCotisYear(null);
                        setUnlinkedOnly(!active);
                      } else {
                        setUnlinkedOnly(false);
                        setCotisYear(active ? null : y);
                      }
                    }}
                  >
                    <div className="progress-row">
                      <span>
                        {y === 'sans' ? (
                          'Sans membre (année inconnue)'
                        ) : (
                          <>
                            <strong>Cotisation {y}</strong>
                            {y > year && <span className="year-tag ahead">payée d'avance</span>}
                            {y < year && <span className="year-tag late">en retard</span>}
                          </>
                        )}
                      </span>
                      <span className="amount">
                        {v.n} · {euros(v.total)}
                      </span>
                    </div>
                  </button>
                );
              })}
              <IonNote className="breakdown-hint">
                L'exercice compte les encaissements de l'année ; l'année de cotisation est celle pour laquelle le membre a payé. Touchez une ligne pour filtrer.
              </IonNote>
            </IonCardContent>
          </IonCard>
        )}

        <IonList>
          <IonItem lines="none">
            <IonSelect label="Exercice" value={year} onIonChange={(e) => setYear(e.detail.value)}>
              {years.map((y) => (
                <IonSelectOption key={y} value={y}>{y}</IonSelectOption>
              ))}
            </IonSelect>
          </IonItem>
          <IonItem lines="none">
            <IonSegment value={filter} onIonChange={(e) => setFilter(e.detail.value as Filter)}>
              <IonSegmentButton value="toutes"><IonLabel>Toutes</IonLabel></IonSegmentButton>
              <IonSegmentButton value="recette"><IonLabel>Recettes</IonLabel></IonSegmentButton>
              <IonSegmentButton value="dépense"><IonLabel>Dépenses</IonLabel></IonSegmentButton>
            </IonSegment>
          </IonItem>
          <IonItem lines="none" className="tx-search">
            <IonSearchbar
              placeholder="Rechercher un libellé, un commentaire ou un montant"
              value={query}
              debounce={150}
              onIonInput={(e) => setQuery(e.detail.value ?? '')}
            />
          </IonItem>
          {yearCats.length > 0 && (
            <div className="cat-chips" role="group" aria-label="Filtrer par catégorie">
              <IonChip outline={cats.length > 0} color={cats.length === 0 ? 'primary' : 'medium'} onClick={() => setCats([])} aria-pressed={cats.length === 0}>
                <IonLabel>Toutes catégories</IonLabel>
              </IonChip>
              {yearCats.map(([c, n]) => {
                const on = cats.includes(c);
                return (
                  <IonChip key={c} outline={!on} color={on ? 'primary' : 'medium'} onClick={() => toggleCat(c)} aria-pressed={on}>
                    {on && <IonIcon icon={checkmark} />}
                    <IonLabel>{c} <span className="chip-count">{n}</span></IonLabel>
                  </IonChip>
                );
              })}
            </div>
          )}
          {(unlinkedCount > 0 || unlinkedOnly) && (
            <div className="unlinked-banner">
              <IonIcon icon={personAddOutline} />
              <span>
                {unlinkedCount === 0
                  ? 'Toutes les cotisations sont rattachées à un membre.'
                  : <><strong>{unlinkedCount}</strong> cotisation{unlinkedCount > 1 ? 's' : ''} {year} sans membre : {unlinkedCount > 1 ? 'rattachez-les pour créer les reçus' : 'rattachez-la pour créer le reçu'}.</>}
              </span>
              <IonButton size="small" fill={unlinkedOnly ? 'solid' : 'outline'} onClick={() => setUnlinkedOnly(!unlinkedOnly)}>
                {unlinkedOnly ? 'Tout afficher' : 'Afficher'}
              </IonButton>
            </div>
          )}
          {filtered && (
            <div className="filter-summary" role="status">
              <span>
                <strong>{shown.length}</strong> opération{shown.length > 1 ? 's' : ''}
                {shownIn > 0 && <span className="amount in"> +{euros(shownIn)}</span>}
                {shownOut > 0 && <span className="amount out"> −{euros(shownOut)}</span>}
                {shownIn > 0 && shownOut > 0 && <> · solde <strong>{euros(shownIn - shownOut)}</strong></>}
              </span>
              <IonButton size="small" fill="clear" onClick={resetFilters}>
                <IonIcon slot="start" icon={closeCircle} /> Effacer les filtres
              </IonButton>
            </div>
          )}

          {groups.length === 0 && (
            <div className="empty-state">
              <IonIcon icon={walletOutline} />
              <p>{filtered ? 'Aucune opération ne correspond aux filtres.' : `Aucune opération pour ${year}.`}</p>
              {filtered && <IonButton fill="clear" onClick={resetFilters}>Effacer les filtres</IonButton>}
            </div>
          )}

          {groups.map(([month, items]) => (
            <IonItemGroup key={month}>
              <IonItemDivider sticky>
                <IonLabel>{MONTHS[month]} {year}</IonLabel>
              </IonItemDivider>
              {items.map((t) => (
                <IonItemSliding key={t.id}>
                  <IonItem button onClick={() => openEdit(t)}>
                    <IonLabel>
                      <h3>
                        {t.label} {(t.subscriptionId || t.donationId) && <IonIcon icon={link} color="medium" />}
                      </h3>
                      <p>
                        {formatDate(t.date)} · {t.category}
                        {subYear(t) !== undefined && (
                          <span className={`year-tag${subYear(t)! > year ? ' ahead' : subYear(t)! < year ? ' late' : ''}`}>
                            année {subYear(t)}
                          </span>
                        )}
                      </p>
                      {t.note && (
                        <p className="tx-note">
                          <IonIcon icon={chatbubbleEllipsesOutline} aria-label="Commentaire" /> {t.note}
                        </p>
                      )}
                    </IonLabel>
                    {isUnlinkedCotisation(t) && (
                      <IonButton
                        slot="end"
                        size="small"
                        fill="outline"
                        className="link-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          setLinking(t);
                        }}
                      >
                        <IonIcon slot="start" icon={personAddOutline} />
                        <span className="hide-sm">Rattacher</span>
                      </IonButton>
                    )}
                    <span slot="end" className={`amount ${t.type === 'recette' ? 'in' : 'out'}`}>
                      {t.type === 'recette' ? '+' : '−'}{euros(t.amount)}
                    </span>
                  </IonItem>
                  <IonItemOptions side="end">
                    <IonItemOption color="danger" onClick={() => confirmDelete(t)}>
                      <IonIcon slot="icon-only" icon={trash} />
                    </IonItemOption>
                  </IonItemOptions>
                </IonItemSliding>
              ))}
            </IonItemGroup>
          ))}
        </IonList>
        <div style={{ height: 80 }} />

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton onClick={openNew} aria-label="Ajouter une opération">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
        <BankImportModal isOpen={importOpen} onClose={() => setImportOpen(false)} />
        <TransactionForm
          isOpen={formOpen}
          transaction={editing}
          onClose={() => setFormOpen(false)}
          onSaved={(t) => {
            if (isUnlinkedCotisation(t)) setLinking(t);
          }}
        />
        <LinkMemberModal
          isOpen={!!linking}
          transaction={linking && (transactions.find((x) => x.id === linking.id) ?? linking)}
          onClose={() => setLinking(undefined)}
          onDone={(message) => presentToast({ message, duration: 2500, color: 'success', position: 'top' })}
        />
        <FiscalReceiptModal isOpen={!!fiscal} don={fiscal} settings={settings} onClose={() => setFiscal(undefined)} />
        <ReceiptModal
          isOpen={!!receipt}
          sub={receipt}
          member={members.find((m) => m.id === receipt?.memberId)}
          settings={settings}
          onClose={() => setReceipt(undefined)}
          onChangeMember={() => {
            const t = transactions.find((x) => x.subscriptionId === receipt?.id);
            setReceipt(undefined);
            if (t) setLinking(t);
          }}
        />
      </IonContent>
    </IonPage>
  );
};

export default Treasury;
