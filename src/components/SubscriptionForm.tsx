import { useEffect, useState } from 'react';
import { IonInput, IonItem, IonList, IonNote, IonSelect, IonSelectOption } from '@ionic/react';
import FormModal from './FormModal';
import { PAYMENT_METHODS, PaymentMethod, Subscription } from '../data/types';
import { currentYear, today } from '../data/utils';
import { useStore } from '../data/store';

interface Props {
  isOpen: boolean;
  memberId: string;
  onClose: () => void;
  onCreated?: (s: Subscription) => void;
}

const SubscriptionForm: React.FC<Props> = ({ isOpen, memberId, onClose, onCreated }) => {
  const { settings, addSubscription, subscriptions } = useStore();
  const [year, setYear] = useState(currentYear());
  const [amount, setAmount] = useState(settings.defaultFee);
  const [date, setDate] = useState(today());
  const [method, setMethod] = useState<PaymentMethod>('Virement');

  useEffect(() => {
    if (isOpen) {
      setYear(currentYear());
      setAmount(settings.defaultFee);
      setDate(today());
    }
  }, [isOpen, settings.defaultFee]);

  const alreadyPaid = subscriptions.some((s) => s.memberId === memberId && s.year === year);
  const canSave = amount > 0 && year > 1900 && !!date && !alreadyPaid;

  return (
    <FormModal
      isOpen={isOpen}
      title="Enregistrer une cotisation"
      onClose={onClose}
      canSave={canSave}
      onSave={() => {
        const sub = addSubscription({ memberId, year, amount, date, method });
        onClose();
        onCreated?.(sub);
      }}
    >
      <IonList inset>
        <IonItem>
          <IonInput label="Année" labelPlacement="stacked" type="number" value={year} onIonInput={(e) => setYear(Number(e.detail.value))} />
        </IonItem>
        <IonItem>
          <IonInput label="Montant (€)" labelPlacement="stacked" type="number" inputmode="decimal" min="0" step="0.01" value={amount} onIonInput={(e) => setAmount(Number(e.detail.value))} />
        </IonItem>
        <IonItem>
          <IonInput label="Date de paiement" labelPlacement="stacked" type="date" value={date} onIonInput={(e) => setDate(e.detail.value ?? '')} />
        </IonItem>
        <IonItem>
          <IonSelect label="Moyen de paiement" value={method} onIonChange={(e) => setMethod(e.detail.value)}>
            {PAYMENT_METHODS.map((p) => (
              <IonSelectOption key={p} value={p}>{p}</IonSelectOption>
            ))}
          </IonSelect>
        </IonItem>
      </IonList>
      {alreadyPaid && (
        <IonNote color="danger" className="ion-padding-horizontal">
          Une cotisation est déjà enregistrée pour {year}.
        </IonNote>
      )}
      <IonNote className="ion-padding-horizontal" style={{ display: 'block', marginTop: 8 }}>
        Une recette sera automatiquement ajoutée à la trésorerie et un reçu numéroté sera généré.
      </IonNote>
    </FormModal>
  );
};

export default SubscriptionForm;
