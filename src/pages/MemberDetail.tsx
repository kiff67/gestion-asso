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
import {
  add,
  business,
  call,
  calendarOutline,
  create,
  documentTextOutline,
  globeOutline,
  heartOutline,
  home,
  businessOutline,
  mail,
  trash,
} from 'ionicons/icons';
import { useStore } from '../data/store';
import { currentYear, euros, formatDate } from '../data/utils';
import { isCompany, memberDisplayName, memberInitials, personName, representativesOf } from '../data/member';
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

  const company = isCompany(m);
  const reps = representativesOf(m);
  const feeRate = settings.feeRates.find((r) => r.id === m.feeRateId) ?? settings.feeRates[0];
  const subs = subscriptions.filter((s) => s.memberId === m.id).sort((a, b) => b.year - a.year);
  const memberEvents = events.filter((e) => e.participantIds.includes(m.id)).sort((a, b) => b.date.localeCompare(a.date));
  const ok = isUpToDate(m.id, year);
  const memberDons = donations.filter((d) => d.memberId === m.id).sort((a, b) => b.date.localeCompare(a.date));

  const confirmDelete = () =>
    presentAlert({
      header: 'Supprimer le membre ?',
      message: `${memberDisplayName(m)} sera supprimé(e). L'historique comptable est conservé.`,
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
          <IonTitle>{memberDisplayName(m)}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => setEditOpen(true)} aria-label="Modifier">
              <IonIcon slot="icon-only" icon={create} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <div className="ion-text-center ion-padding">
          <div className={`avatar-initials large${company ? ' company' : ''}`}>
            {company ? <IonIcon icon={business} aria-label="Entreprise" /> : memberInitials(m)}
          </div>
          <h2 style={{ margin: '4px 0' }}>{memberDisplayName(m)}</h2>
          {company && <div className="kind-badge"><IonBadge color="tertiary">Entreprise</IonBadge></div>}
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
          {company && m.siret && (
            <IonItem>
              <IonIcon icon={businessOutline} slot="start" color="primary" />
              <IonLabel>
                <p>SIRET</p>
                <h3>{m.siret.replace(/^(\d{3})(\d{3})(\d{3})(\d{5})?$/, (_, a, b, c, d) => [a, b, c, d].filter(Boolean).join(' '))}</h3>
              </IonLabel>
            </IonItem>
          )}
          {company && m.website && (
            <IonItem href={/^https?:\/\//.test(m.website) ? m.website : `https://${m.website}`} target="_blank" rel="noopener noreferrer">
              <IonIcon icon={globeOutline} slot="start" color="primary" />
              <IonLabel>{m.website.replace(/^https?:\/\//, '')}</IonLabel>
            </IonItem>
          )}
          {m.notes && (
            <IonItem>
              <IonLabel className="ion-text-wrap"><p>{m.notes}</p></IonLabel>
            </IonItem>
          )}
        </IonList>

        {company && (
          <IonList inset>
            <IonListHeader>
              <IonLabel>Représentants ({reps.length})</IonLabel>
              <IonButton size="small" onClick={() => setEditOpen(true)}>
                <IonIcon icon={create} slot="start" /> Modifier
              </IonButton>
            </IonListHeader>
            {reps.length === 0 && (
              <IonItem><IonLabel color="medium">Aucun représentant. Ajoutez-en un avec « Modifier ».</IonLabel></IonItem>
            )}
            {reps.map((r, i) => (
              <IonItem key={r.id} lines={i === reps.length - 1 ? 'none' : 'full'}>
                <div slot="start" className="avatar-initials">{`${r.firstName.charAt(0)}${r.lastName.charAt(0)}`.toUpperCase()}</div>
                <IonLabel className="ion-text-wrap">
                  <h3>
                    {personName(r)}
                    {i === 0 && reps.length > 1 && <IonBadge color="light" className="rep-main">principal</IonBadge>}
                  </h3>
                  {r.position && <p>{r.position}</p>}
                  <p className="rep-contacts">
                    {r.email && <a href={`mailto:${r.email}`}><IonIcon icon={mail} /> {r.email}</a>}
                    {r.phone && <a href={`tel:${r.phone.replace(/\s/g, '')}`}><IonIcon icon={call} /> {r.phone}</a>}
                  </p>
                </IonLabel>
              </IonItem>
            ))}
          </IonList>
        )}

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
