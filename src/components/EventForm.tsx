import { useEffect, useState } from 'react';
import { IonInput, IonItem, IonList, IonTextarea } from '@ionic/react';
import FormModal from './FormModal';
import { AssoEvent } from '../data/types';
import { uid } from '../data/utils';
import { useStore } from '../data/store';

/** Convertit un ISO en valeur pour <input type="datetime-local"> (heure locale). */
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const blank = (): AssoEvent => {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  d.setHours(18, 0, 0, 0);
  return { id: uid(), title: '', date: d.toISOString(), location: '', description: '', capacity: 0, participantIds: [] };
};

interface Props {
  isOpen: boolean;
  event?: AssoEvent;
  onClose: () => void;
}

const EventForm: React.FC<Props> = ({ isOpen, event, onClose }) => {
  const { saveEvent } = useStore();
  const [ev, setEv] = useState<AssoEvent>(blank);

  useEffect(() => {
    if (isOpen) setEv(event ? { ...event } : blank());
  }, [isOpen, event]);

  const set = <K extends keyof AssoEvent>(k: K, v: AssoEvent[K]) => setEv((p) => ({ ...p, [k]: v }));
  const canSave = ev.title.trim() !== '' && !Number.isNaN(new Date(ev.date).getTime());

  return (
    <FormModal
      isOpen={isOpen}
      title={event ? "Modifier l'événement" : 'Nouvel événement'}
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        saveEvent({ ...ev, title: ev.title.trim() });
        onClose();
      }}
    >
      <IonList inset>
        <IonItem>
          <IonInput label="Titre *" labelPlacement="stacked" value={ev.title} onIonInput={(e) => set('title', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput
            label="Date et heure *"
            labelPlacement="stacked"
            type="datetime-local"
            value={toLocalInput(ev.date)}
            onIonInput={(e) => e.detail.value && set('date', new Date(e.detail.value).toISOString())}
          />
        </IonItem>
        <IonItem>
          <IonInput label="Lieu" labelPlacement="stacked" value={ev.location} onIonInput={(e) => set('location', e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonInput
            label="Places (0 = illimité)"
            labelPlacement="stacked"
            type="number"
            min="0"
            value={ev.capacity}
            onIonInput={(e) => set('capacity', Math.max(0, Number(e.detail.value) || 0))}
          />
        </IonItem>
        <IonItem>
          <IonTextarea label="Description" labelPlacement="stacked" autoGrow value={ev.description} onIonInput={(e) => set('description', e.detail.value ?? '')} />
        </IonItem>
      </IonList>
    </FormModal>
  );
};

export default EventForm;
