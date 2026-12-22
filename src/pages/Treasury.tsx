import { useMemo, useState } from 'react';
import {
  IonButton,
  IonButtons,
  IonCard,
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
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { add, cloudUploadOutline, downloadOutline, heart, link, trash, walletOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { Transaction } from '../data/types';
import { currentYear, downloadFile, euros, formatDate, toCsv } from '../data/utils';
import TransactionForm from '../components/TransactionForm';
import BankImportModal from '../components/BankImport';
import ReceiptModal from '../components/Receipt';
import FiscalReceiptModal from '../components/FiscalReceipt';
import { Donation, Subscription } from '../data/types';

type Filter = 'toutes' | 'recette' | 'dépense';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];

const Treasury: React.FC = () => {
  const { transactions, balance, deleteTransaction, subscriptions, members, settings, donations } = useStore();
  const [fiscal, setFiscal] = useState<Donation | undefined>();
  const [receipt, setReceipt] = useState<Subscription | undefined>();
  const [filter, setFilter] = useState<Filter>('toutes');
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
  const income = yearTx.filter((t) => t.type === 'recette').reduce((s, t) => s + t.amount, 0);
  const expense = yearTx.filter((t) => t.type === 'dépense').reduce((s, t) => s + t.amount, 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    yearTx.filter((t) => t.type === 'dépense').forEach((t) => map.set(t.category, (map.get(t.category) ?? 0) + t.amount));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [yearTx]);

  const shown = yearTx
    .filter((t) => filter === 'toutes' || t.type === filter)
    .sort((a, b) => b.date.localeCompare(a.date));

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
      ['Date', 'Type', 'Libellé', 'Catégorie', 'Montant'],
      ...[...yearTx]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((t) => [t.date, t.type, t.label, t.category, (t.type === 'recette' ? t.amount : -t.amount).toFixed(2).replace('.', ',')]),
    ];
    downloadFile(`tresorerie-${year}.csv`, toCsv(rows), 'text/csv');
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

        {byCategory.length > 0 && (
          <IonCard>
            <IonCardHeader>
              <IonCardTitle>Dépenses par catégorie</IonCardTitle>
            </IonCardHeader>
            <IonCardContent>
              {byCategory.map(([cat, total]) => (
                <div key={cat} style={{ marginBottom: 10 }}>
                  <div className="progress-row">
                    <span>{cat}</span>
                    <span className="amount">{euros(total)}</span>
                  </div>
                  <div style={{ height: 6, borderRadius: 3, background: 'rgba(var(--ion-text-color-rgb, 0, 0, 0), 0.1)' }}>
                    <div style={{ height: '100%', width: `${(total / expense) * 100}%`, borderRadius: 3, background: 'var(--ion-color-danger)' }} />
                  </div>
                </div>
              ))}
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

          {groups.length === 0 && (
            <div className="empty-state">
              <IonIcon icon={walletOutline} />
              <p>Aucune opération pour {year}.</p>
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
                      <p>{formatDate(t.date)} · {t.category}</p>
                    </IonLabel>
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
        <TransactionForm isOpen={formOpen} transaction={editing} onClose={() => setFormOpen(false)} />
        <FiscalReceiptModal isOpen={!!fiscal} don={fiscal} settings={settings} onClose={() => setFiscal(undefined)} />
        <ReceiptModal
          isOpen={!!receipt}
          sub={receipt}
          member={members.find((m) => m.id === receipt?.memberId)}
          settings={settings}
          onClose={() => setReceipt(undefined)}
        />
      </IonContent>
    </IonPage>
  );
};

export default Treasury;
