import { useState } from 'react';
import {
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonNote,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { add, calendarOutline } from 'ionicons/icons';
import { useStore } from '../data/store';
import { formatDateTime } from '../data/utils';
import EventForm from '../components/EventForm';

const Events: React.FC = () => {
  const { events } = useStore();
  const [tab, setTab] = useState<'avenir' | 'passes'>('avenir');
  const [formOpen, setFormOpen] = useState(false);

  const now = Date.now();
  const list = events
    .filter((e) => (tab === 'avenir' ? new Date(e.date).getTime() >= now : new Date(e.date).getTime() < now))
    .sort((a, b) => (tab === 'avenir' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar color="primary">
          <IonTitle>Événements</IonTitle>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={tab} onIonChange={(e) => setTab(e.detail.value as 'avenir' | 'passes')}>
            <IonSegmentButton value="avenir"><IonLabel>À venir</IonLabel></IonSegmentButton>
            <IonSegmentButton value="passes"><IonLabel>Passés</IonLabel></IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent>
        {list.length === 0 ? (
          <div className="empty-state">
            <IonIcon icon={calendarOutline} />
            <p>{tab === 'avenir' ? 'Aucun événement prévu.' : 'Aucun événement passé.'}</p>
          </div>
        ) : (
          <IonList>
            {list.map((e) => {
              const full = e.capacity > 0 && e.participantIds.length >= e.capacity;
              return (
                <IonItem key={e.id} routerLink={`/evenements/${e.id}`} detail>
                  <IonIcon icon={calendarOutline} slot="start" color="primary" />
                  <IonLabel>
                    <h2>{e.title}</h2>
                    <p>{formatDateTime(e.date)}</p>
                    {e.location && <p>{e.location}</p>}
                  </IonLabel>
                  <IonNote slot="end" color={full ? 'danger' : undefined}>
                    {e.participantIds.length}{e.capacity > 0 ? ` / ${e.capacity}` : ''}
                  </IonNote>
                </IonItem>
              );
            })}
          </IonList>
        )}

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton onClick={() => setFormOpen(true)} aria-label="Ajouter un événement">
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
        <EventForm isOpen={formOpen} onClose={() => setFormOpen(false)} />
      </IonContent>
    </IonPage>
  );
};

export default Events;
