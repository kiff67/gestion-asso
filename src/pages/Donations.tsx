import { useMemo, useState } from 'react';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { add, business, create, heartOutline, person, printOutline, trash, warning } from 'ionicons/icons';
import { donorLabel, useStore } from '../data/store';
import { Donation } from '../data/types';
import { currentYear, euros, formatDate } from '../data/utils';
import DonationForm from '../components/DonationForm';
import FiscalReceiptModal, { fiscalBlockers, printFiscalReceipts } from '../components/FiscalReceipt';

const Donations: React.FC = () => {
  const { donations, settings, deleteDonation } = useStore();
  const [year, setYear] = useState(currentYear());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Donation | undefined>();
  const [receipt, setReceipt] = useState<Donation | undefined>();
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();

  const blockers = fiscalBlockers(settings);
  const years = useMemo(() => {
    const set = new Set(donations.map((d) => Number(d.date.slice(0, 4))));
    set.add(currentYear());
    return [...set].sort((a, b) => b - a);
  }, [donations]);

  const list = donations
    .filter((d) => d.date.startsWith(String(year)))
    .sort((a, b) => b.receiptNumber.localeCompare(a.receiptNumber));
  const total = list.reduce((s, d) => s + d.amount, 0);
  const donors = new Set(list.map((d) => `${d.donorName}|${d.donorFirstName}|${d.donorPostalCode}`)).size;

  const printAll = () => {
    if (!list.length) return;
    const ordered = [...list].sort((a, b) => a.receiptNumber.localeCompare(b.receiptNumber));
    if (!printFiscalReceipts(ordered, settings, `Reçus fiscaux ${year}`))
      presentToast({ message: "L'impression n'est pas disponible ici", duration: 2000, color: 'warning', position: 'top' });
  };

  const confirmDelete = (d: Donation) =>
    presentAlert({
      header: 'Supprimer ce don ?',
      message: `Reçu ${d.receiptNumber} – ${donorLabel(d)}. Si le reçu a déjà été remis au donateur, ne le supprimez pas : son numéro ne pourra pas être réutilisé.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Supprimer', role: 'destructive', handler: () => deleteDonation(d.id) },
      ],
    });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start"><IonBackButton defaultHref="/tresorerie" /></IonButtons>
          <IonTitle>Dons et reçus fiscaux</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={printAll} disabled={!list.length || blockers.length > 0} aria-label="Imprimer tous les reçus de l'année">
              <IonIcon slot="icon-only" icon={printOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {blockers.length > 0 && (
          <IonCard color="warning">
            <IonCardContent>
              <IonIcon icon={warning} /> <strong>Reçus fiscaux désactivés.</strong> À compléter dans Réglages : {blockers.join(', ')}.
              <IonButton size="small" fill="outline" color="dark" routerLink="/parametres" style={{ display: 'block', marginTop: 8 }}>
                Ouvrir les réglages
              </IonButton>
            </IonCardContent>
          </IonCard>
        )}

        <div className="stat-grid">
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Dons {year}</div>
              <div className="stat-value">{euros(total)}</div>
            </IonCardContent>
          </IonCard>
          <IonCard>
            <IonCardContent>
              <div className="stat-label">Donateurs</div>
              <div className="stat-value">{donors}</div>
            </IonCardContent>
          </IonCard>
        </div>

        <IonList>
          <IonItem lines="none">
            <IonSelect label="Année" value={year} onIonChange={(e) => setYear(e.detail.value)}>
              {years.map((y) => <IonSelectOption key={y} value={y}>{y}</IonSelectOption>)}
            </IonSelect>
          </IonItem>

          {list.length === 0 && (
            <div className="empty-state">
              <IonIcon icon={heartOutline} />
              <p>Aucun don enregistré pour {year}.</p>
            </div>
          )}

          {list.map((d) => (
            <IonItemSliding key={d.id}>
              <IonItem button detail={false} onClick={() => setReceipt(d)}>
                <IonIcon icon={d.donorKind === 'entreprise' ? business : person} slot="start" color="medium" />
                <IonLabel>
                  <h3>{donorLabel(d)}</h3>
                  <p>{formatDate(d.date)} · {d.nature} · reçu {d.receiptNumber}</p>
                </IonLabel>
                <span slot="end" className="amount in">{euros(d.amount)}</span>
              </IonItem>
              <IonItemOptions side="end">
                <IonItemOption onClick={() => { setEditing(d); setFormOpen(true); }}>
                  <IonIcon slot="icon-only" icon={create} />
                </IonItemOption>
                <IonItemOption color="danger" onClick={() => confirmDelete(d)}>
                  <IonIcon slot="icon-only" icon={trash} />
                </IonItemOption>
              </IonItemOptions>
            </IonItemSliding>
          ))}
        </IonList>
        {list.length > 0 && (
          <IonNote className="ion-padding" style={{ display: 'block' }}>
            Touchez un don pour voir son reçu ; glissez vers la gauche pour le modifier ou le supprimer.
          </IonNote>
        )}
        <div style={{ height: 80 }} />

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton onClick={() => { setEditing(undefined); setFormOpen(true); }} aria-label="Enregistrer un don">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
        <DonationForm isOpen={formOpen} donation={editing} onClose={() => setFormOpen(false)} onSaved={setReceipt} />
        <FiscalReceiptModal isOpen={!!receipt} don={receipt} settings={settings} onClose={() => setReceipt(undefined)} />
      </IonContent>
    </IonPage>
  );
};

export default Donations;
