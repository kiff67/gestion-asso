import { useState } from 'react';
import { RouteComponentProps } from 'react-router-dom';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCard,
  IonCardContent,
  IonCardHeader,
  IonCardSubtitle,
  IonCardTitle,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonProgressBar,
  IonSearchbar,
  IonTitle,
  IonToolbar,
  useIonAlert,
  useIonToast,
} from '@ionic/react';
import { create, location as locationIcon, time, trash } from 'ionicons/icons';
import { useStore } from '../data/store';
import { formatDateTime, normalize } from '../data/utils';
import EventForm from '../components/EventForm';
import { compareMembers, memberDisplayName, memberSearchText } from '../data/member';

const EventDetail: React.FC<RouteComponentProps<{ id: string }>> = ({ match, history }) => {
  const { events, members, toggleParticipant, deleteEvent } = useStore();
  const [editOpen, setEditOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [presentAlert] = useIonAlert();
  const [presentToast] = useIonToast();

  const ev = events.find((e) => e.id === match.params.id);

  if (!ev) {
    return (
      <IonPage>
        <IonHeader>
          <IonToolbar color="primary">
            <IonButtons slot="start"><IonBackButton defaultHref="/evenements" /></IonButtons>
            <IonTitle>Événement</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonContent className="ion-padding">Événement introuvable.</IonContent>
      </IonPage>
    );
  }

  const count = ev.participantIds.length;
  const full = ev.capacity > 0 && count >= ev.capacity;
  const q = normalize(query);
  const candidates = members
    .filter((m) => m.active || ev.participantIds.includes(m.id))
    .filter((m) => !q || memberSearchText(m).includes(q))
    .sort(compareMembers);

  const onToggle = (memberId: string) => {
    if (!ev.participantIds.includes(memberId) && full) {
      presentToast({ message: 'Événement complet.', duration: 1800, color: 'warning', position: 'top' });
      return;
    }
    toggleParticipant(ev.id, memberId);
  };

  const confirmDelete = () =>
    presentAlert({
      header: "Supprimer l'événement ?",
      message: ev.title,
      buttons: [
        { text: 'Annuler', role: 'cancel' },
        {
          text: 'Supprimer',
          role: 'destructive',
          handler: () => {
            deleteEvent(ev.id);
            history.replace('/evenements');
          },
        },
      ],
    });

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonButtons slot="start"><IonBackButton defaultHref="/evenements" /></IonButtons>
          <IonTitle>{ev.title}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => setEditOpen(true)} aria-label="Modifier">
              <IonIcon slot="icon-only" icon={create} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        <IonCard>
          <IonCardHeader>
            <IonCardSubtitle>
              <IonIcon icon={time} /> {formatDateTime(ev.date)}
            </IonCardSubtitle>
            <IonCardTitle>{ev.title}</IonCardTitle>
            {ev.location && (
              <IonCardSubtitle>
                <IonIcon icon={locationIcon} /> {ev.location}
              </IonCardSubtitle>
            )}
          </IonCardHeader>
          <IonCardContent>
            {ev.description && <p style={{ whiteSpace: 'pre-wrap', marginBottom: 12 }}>{ev.description}</p>}
            <div className="progress-row">
              <span>Inscrits</span>
              <strong>{count}{ev.capacity > 0 ? ` / ${ev.capacity}` : ''}</strong>
            </div>
            {ev.capacity > 0 && <IonProgressBar value={count / ev.capacity} color={full ? 'danger' : 'primary'} />}
          </IonCardContent>
        </IonCard>

        <IonList inset>
          <IonListHeader><IonLabel>Participants</IonLabel></IonListHeader>
          <IonSearchbar placeholder="Rechercher un membre" value={query} onIonInput={(e) => setQuery(e.detail.value ?? '')} />
          {candidates.length === 0 && (
            <IonItem><IonLabel color="medium">Aucun membre.</IonLabel></IonItem>
          )}
          {candidates.map((m) => (
            <IonItem key={m.id}>
              <IonCheckbox
                checked={ev.participantIds.includes(m.id)}
                onIonChange={() => onToggle(m.id)}
                justify="space-between"
              >
                {memberDisplayName(m)}
              </IonCheckbox>
            </IonItem>
          ))}
        </IonList>

        <div className="ion-padding">
          <IonButton expand="block" color="danger" fill="outline" onClick={confirmDelete}>
            <IonIcon icon={trash} slot="start" /> Supprimer l'événement
          </IonButton>
        </div>

        <EventForm isOpen={editOpen} event={ev} onClose={() => setEditOpen(false)} />
      </IonContent>
    </IonPage>
  );
};

export default EventDetail;
