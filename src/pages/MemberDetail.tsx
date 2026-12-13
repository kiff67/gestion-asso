import { useState } from 'react';
import { RouteComponentProps } from 'react-router-dom';
import {
  IonBackButton,
  IonBadge,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonItemOption,
  IonItemOptions,
  IonItemSliding,
  IonLabel,
  IonList,
  IonListHeader,
  IonNote,
  IonPage,
  IonText,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { add, call, calendarOutline, create, documentTextOutline, heartOutline, home, mail, trash } from 'ionicons/icons';
import { useStore } from '../data/store';
import { currentYear, euros, formatDate, initials } from '../data/utils';
import MemberForm from '../components/MemberForm';
import SubscriptionForm from '../components/SubscriptionForm';
import ReceiptModal from '../components/Receipt';
import { Donation, Subscription } from '../data/types';
import DonationForm from '../components/DonationForm';
import FiscalReceiptModal from '../components/FiscalReceipt';

const MemberDetail: React.FC<RouteComponentProps<{ id: string }>> = ({ match, history }) => {
  const { members, subscriptions, events, donations, settings, isUpToDate, deleteMember, deleteSubscription } = useStore();
  const [donOpen, setDonOpen] = useState(false);
  const [fiscal, setFiscal] = useState<Donation | undefined>();
  const [editOpen, setEditOpen] = useState(false);
  const [subOpen, setSubOpen] = useState(false);
  const [receipt, setReceipt] = useState<Subscription | undefined>();
  const [presentAlert] = useIonAlert();

  const m = members.find((x) => x.id === match.params.id);
  const year = currentYear();

  if (!m) {
    return (
      <IonPage>
        <IonHeader>
          <IonToolbar color="primary">
            <IonButtons slot="start"><IonBackButton defaultHref="/membres" /></IonButtons>
            <IonTitle>Membre</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">Membre introuvable.</IonContent>
      </IonPage>
    );
  }

  const feeRate = settings.feeRates.find((r) => r.id === m.feeRateId) ?? settings.feeRates[0];
  const subs = subscriptions.filter((s) => s.memberId === m.id).sort((a, b) => b.year - a.year);
  const memberEvents = events.filter((e) => e.participantIds.includes(m.id)).sort((a, b) => b.date.localeCompare(a.date));
  const ok = isUpToDate(m.id, year);
  const memberDons = donations.filter((d) => d.memberId === m.id).sort((a, b) => b.date.localeCompare(a.date));

  const confirmDelete = () =>
    presentAlert({
      header: 'Supprimer le membre ?',
      message: `${m.firstName} ${m.lastName} sera supprimé(e). L'historique comptable est conservé.`,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Supprimer',
          role: 'destructive',
          handler: () => {
            deleteMember(m.id);
            history.replace('/membres');
          },
        },
      ],
    });

  const confirmDeleteSub = (id: string, y: number) =>
    presentAlert({
      header: `Supprimer la cotisation ${y} ?`,
      message: 'La recette associée sera aussi retirée de la trésorerie.',
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        { text: 'Supprimer', role: 'destructive', handler: () => deleteSubscription(id) },
      ],
    });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start"><IonBackButton defaultHref="/membres" /></IonButtons>
          <IonTitle>{m.firstName} {m.lastName}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => setEditOpen(true)} aria-label="Modifier">
              <IonIcon slot="icon-only" icon={create} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="ion-text-center ion-padding">
          <div className="avatar-initials large">{initials(m.firstName, m.lastName)}</div>
          <h2 style={{ margin: '4px 0' }}>{m.firstName} {m.lastName}</h2>
          <IonText color="medium">{m.role} · membre depuis le {formatDate(m.joinDate)}</IonText>
          {feeRate && <div><IonText color="medium">Tarif : {feeRate.label} ({euros(feeRate.amount)})</IonText></div>}
          <div style={{ marginTop: 8 }}>
            {!m.active ? (
              <IonBadge color="medium">Inactif</IonBadge>
            ) : (
              <IonBadge color={ok ? 'success' : 'warning'}>{ok ? `Cotisation ${year} réglée` : `Cotisation ${year} à régler`}</IonBadge>
            )}
          </div>
        </div>

        <IonList inset>
          {m.email && (
            <IonItem href={`mailto:${m.email}`}>
              <IonIcon icon={mail} slot="start" color="primary" />
              <IonLabel>{m.email}</IonLabel>
            </IonItem>
          )}
          {m.phone && (
            <IonItem href={`tel:${m.phone.replace(/\s/g, '')}`}>
              <IonIcon icon={call} slot="start" color="primary" />
              <IonLabel>{m.phone}</IonLabel>
            </IonItem>
          )}
          {m.address && (
            <IonItem>
              <IonIcon icon={home} slot="start" color="primary" />
              <IonLabel className="ion-text-wrap">{m.address}</IonLabel>
            </IonItem>
          )}
          {m.notes && (
            <IonItem>
              <IonLabel className="ion-text-wrap"><p>{m.notes}</p></IonLabel>
            </IonItem>
          )}
        </IonList>

        <IonList inset>
          <IonListHeader>
            <IonLabel>Cotisations</IonLabel>
            <IonButton size="small" onClick={() => setSubOpen(true)}>
              <IonIcon icon={add} slot="start" /> Ajouter
            </IonButton>
          </IonListHeader>
          {subs.length === 0 && (
            <IonItem><IonLabel color="medium">Aucune cotisation enregistrée.</IonLabel></IonItem>
          )}
          {subs.map((s) => (
            <IonItemSliding key={s.id}>
              <IonItem button detail={false} onClick={() => setReceipt(s)}>
                <IonIcon icon={documentTextOutline} slot="start" color="medium" />
                <IonLabel>
                  <h3>Année {s.year}</h3>
                  <p>{s.rateLabel ? `${s.rateLabel} · ` : ''}{formatDate(s.date)} · {s.method} · reçu n° {s.receiptNumber}</p>
                </IonLabel>
                <span slot="end" className="amount in">{euros(s.amount)}</span>
              </IonItem>
              <IonItemOptions side="end">
                <IonItemOption color="danger" onClick={() => confirmDeleteSub(s.id, s.year)}>
                  <IonIcon slot="icon-only" icon={trash} />
                </IonItemOption>
              </IonItemOptions>
            </IonItemSliding>
          ))}
        </IonList>

        <IonList inset>
          <IonListHeader>
            <IonLabel>Dons</IonLabel>
            <IonButton size="small" onClick={() => setDonOpen(true)}>
              <IonIcon icon={add} slot="start" /> Ajouter
            </IonButton>
          </IonListHeader>
          {memberDons.length === 0 && (
            <IonItem><IonLabel color="medium">Aucun don enregistré.</IonLabel></IonItem>
          )}
          {memberDons.map((d) => (
            <IonItem key={d.id} button detail={false} onClick={() => setFiscal(d)}>
              <IonIcon icon={heartOutline} slot="start" color="medium" />
              <IonLabel>
                <h3>{d.nature}</h3>
                <p>{formatDate(d.date)} · reçu fiscal {d.receiptNumber}</p>
              </IonLabel>
              <span slot="end" className="amount in">{euros(d.amount)}</span>
            </IonItem>
          ))}
        </IonList>

        <IonList inset>
          <IonListHeader><IonLabel>Participations</IonLabel></IonListHeader>
          {memberEvents.length === 0 && (
            <IonItem><IonLabel color="medium">Aucune participation.</IonLabel></IonItem>
          )}
          {memberEvents.map((e) => (
            <IonItem key={e.id} routerLink={`/evenements/${e.id}`} detail>
              <IonIcon icon={calendarOutline} slot="start" color="primary" />
              <IonLabel>{e.title}</IonLabel>
              <IonNote slot="end">{formatDate(e.date)}</IonNote>
            </IonItem>
          ))}
        </IonList>

        <div className="ion-padding">
          <IonButton expand="block" color="danger" fill="outline" onClick={confirmDelete}>
            <IonIcon icon={trash} slot="start" /> Supprimer ce membre
          </IonButton>
        </div>

        <MemberForm isOpen={editOpen} member={m} onClose={() => setEditOpen(false)} />
        <SubscriptionForm isOpen={subOpen} memberId={m.id} onClose={() => setSubOpen(false)} onCreated={setReceipt} />
        <DonationForm isOpen={donOpen} presetMemberId={m.id} onClose={() => setDonOpen(false)} onSaved={setFiscal} />
        <FiscalReceiptModal isOpen={!!fiscal} don={fiscal} settings={settings} onClose={() => setFiscal(undefined)} />
        <ReceiptModal isOpen={!!receipt} sub={receipt} member={m} settings={settings} onClose={() => setReceipt(undefined)} />
      </IonContent>
    </IonPage>
  );
};

export default MemberDetail;
